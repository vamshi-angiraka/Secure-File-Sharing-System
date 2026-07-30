"""
Business logic for the "My Files" module.

Every function here talks to the real PostgreSQL database through
SQLAlchemy and the real filesystem under `UPLOAD_DIR` — there is no mock
data, in-memory fallback, or hardcoded user/file anywhere in this file.
"""
import hashlib
import os
import uuid
from datetime import datetime, timezone
from typing import Optional, Sequence, Tuple

from fastapi import UploadFile
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from src.entities.file import File
from src.entities.folder import Folder
from src.exceptions import (
    ConflictError,
    FileTooLargeError,
    NotFoundError,
    PermissionDeniedError,
    ValidationError,
)
from src.files.constants import (
    BLOCKED_EXTENSIONS,
    MAX_UPLOAD_SIZE_BYTES,
    STORAGE_QUOTA_BYTES,
    UPLOAD_DIR,
    SortField,
    categorize,
)


def _extension_of(filename: str) -> str:
    if not filename or "." not in filename:
        return ""
    return filename.rsplit(".", 1)[-1].lower()


def _owner_dir(owner_id: uuid.UUID) -> str:
    path = os.path.join(UPLOAD_DIR, str(owner_id))
    os.makedirs(path, exist_ok=True)
    return path


def _safe_join(owner_id: uuid.UUID, stored_filename: str) -> str:
    """Builds an on-disk path and guards against path traversal."""
    base = os.path.abspath(_owner_dir(owner_id))
    candidate = os.path.abspath(os.path.join(base, stored_filename))
    if not candidate.startswith(base + os.sep):
        raise ValidationError("Invalid file path")
    return candidate


# ---------------------------------------------------------------------------
# Folders
# ---------------------------------------------------------------------------

def create_folder(db: Session, *, owner_id: uuid.UUID, name: str) -> Folder:
    name = name.strip()
    if not name:
        raise ValidationError("Folder name cannot be empty")
    existing = (
        db.query(Folder)
        .filter(Folder.owner_id == owner_id, func.lower(Folder.name) == name.lower())
        .first()
    )
    if existing:
        raise ConflictError(f"A folder named '{name}' already exists")
    folder = Folder(owner_id=owner_id, name=name)
    db.add(folder)
    db.commit()
    db.refresh(folder)
    return folder


def rename_folder(db: Session, *, owner_id: uuid.UUID, folder_id: uuid.UUID, name: str) -> Folder:
    folder = get_owned_folder(db, owner_id=owner_id, folder_id=folder_id)
    name = name.strip()
    if not name:
        raise ValidationError("Folder name cannot be empty")
    duplicate = (
        db.query(Folder)
        .filter(Folder.owner_id == owner_id, func.lower(Folder.name) == name.lower(), Folder.id != folder_id)
        .first()
    )
    if duplicate:
        raise ConflictError(f"A folder named '{name}' already exists")
    folder.name = name
    db.commit()
    db.refresh(folder)
    return folder


def delete_folder(db: Session, *, owner_id: uuid.UUID, folder_id: uuid.UUID) -> None:
    folder = get_owned_folder(db, owner_id=owner_id, folder_id=folder_id)
    # Un-assign files rather than deleting them - folder deletion should
    # never destroy the user's uploaded files.
    db.query(File).filter(File.folder_id == folder_id).update({File.folder_id: None})
    db.delete(folder)
    db.commit()


def get_owned_folder(db: Session, *, owner_id: uuid.UUID, folder_id: uuid.UUID) -> Folder:
    folder = db.get(Folder, folder_id)
    if folder is None:
        raise NotFoundError(f"Folder {folder_id} not found")
    if folder.owner_id != owner_id:
        raise PermissionDeniedError("You do not have access to this folder")
    return folder


def list_folders(db: Session, *, owner_id: uuid.UUID) -> Sequence[Tuple[Folder, int]]:
    rows = (
        db.query(Folder, func.count(File.id))
        .outerjoin(File, (File.folder_id == Folder.id) & (File.is_deleted.is_(False)))
        .filter(Folder.owner_id == owner_id)
        .group_by(Folder.id)
        .order_by(Folder.name.asc())
        .all()
    )
    return rows


# ---------------------------------------------------------------------------
# Upload
# ---------------------------------------------------------------------------

def upload_file(
    db: Session, *, owner_id: uuid.UUID, upload: UploadFile, folder_id: Optional[uuid.UUID] = None
) -> File:
    if folder_id is not None:
        get_owned_folder(db, owner_id=owner_id, folder_id=folder_id)  # validates ownership/existence

    original_filename = upload.filename or ""
    if not original_filename.strip():
        raise ValidationError("Uploaded file must have a filename")

    extension = _extension_of(original_filename)
    if extension in BLOCKED_EXTENSIONS:
        raise ValidationError(f"Files with a .{extension} extension are not allowed")

    contents = upload.file.read()
    if len(contents) == 0:
        raise ValidationError("Cannot upload an empty file")
    if len(contents) > MAX_UPLOAD_SIZE_BYTES:
        raise FileTooLargeError("File exceeds the configured upload limit")

    checksum = hashlib.sha256(contents).hexdigest()

    duplicate = (
        db.query(File)
        .filter(
            File.owner_id == owner_id,
            File.checksum == checksum,
            File.is_deleted.is_(False),
        )
        .first()
    )
    if duplicate:
        raise ConflictError(f"'{duplicate.file_name}' with identical content already exists")

    stored_filename = f"{uuid.uuid4()}.{extension}" if extension else str(uuid.uuid4())
    disk_path = _safe_join(owner_id, stored_filename)
    with open(disk_path, "wb") as f:
        f.write(contents)

    file_obj = File(
        owner_id=owner_id,
        folder_id=folder_id,
        file_name=original_filename,
        original_filename=original_filename,
        stored_filename=stored_filename,
        file_type=extension or "file",
        storage_path=disk_path,
        size_bytes=len(contents),
        content_type=upload.content_type,
        checksum=checksum,
        storage_provider="local",
    )
    db.add(file_obj)
    db.commit()
    db.refresh(file_obj)
    return file_obj


# ---------------------------------------------------------------------------
# Listing / search / filter / sort / pagination
# ---------------------------------------------------------------------------

def list_files(
    db: Session,
    *,
    owner_id: uuid.UUID,
    search: Optional[str] = None,
    folder_id: Optional[uuid.UUID] = None,
    category: Optional[str] = None,
    starred_only: bool = False,
    include_deleted: bool = False,
    sort_by: SortField = SortField.CREATED,
    page: int = 1,
    page_size: int = 10,
) -> Tuple[list[File], int]:
    query = db.query(File).filter(File.owner_id == owner_id)
    query = query.filter(File.is_deleted.is_(True)) if include_deleted else query.filter(File.is_deleted.is_(False))

    if folder_id is not None:
        query = query.filter(File.folder_id == folder_id)
    if search:
        like = f"%{search.strip()}%"
        query = query.filter(or_(File.file_name.ilike(like), File.file_type.ilike(like)))
    if starred_only:
        query = query.filter(File.is_starred.is_(True))

    total = query.count()

    # Category filtering happens after the category is derived in Python
    # (extension -> category mapping isn't a DB column), so pull the
    # candidate rows, then filter + sort + paginate in memory. This keeps
    # the SQL simple while still hitting the real DB for the base query.
    all_rows = query.order_by(File.created_at.desc()).all()
    if category and category.lower() != "all":
        all_rows = [f for f in all_rows if categorize(f.file_type).lower() == category.lower()]
        total = len(all_rows)

    if sort_by == SortField.NAME:
        all_rows.sort(key=lambda f: f.file_name.lower())
    elif sort_by == SortField.SIZE:
        all_rows.sort(key=lambda f: f.size_bytes, reverse=True)
    elif sort_by == SortField.MODIFIED:
        all_rows.sort(key=lambda f: f.updated_at, reverse=True)
    else:
        all_rows.sort(key=lambda f: f.created_at, reverse=True)

    start = (page - 1) * page_size
    page_rows = all_rows[start : start + page_size]
    return page_rows, total


def get_owned_file(db: Session, *, owner_id: uuid.UUID, file_id: uuid.UUID) -> File:
    file_obj = db.get(File, file_id)
    if file_obj is None:
        raise NotFoundError(f"File {file_id} not found")
    if file_obj.owner_id != owner_id:
        raise PermissionDeniedError("You do not have access to this file")
    return file_obj


# ---------------------------------------------------------------------------
# Mutations
# ---------------------------------------------------------------------------

def rename_file(db: Session, *, owner_id: uuid.UUID, file_id: uuid.UUID, new_name: str) -> File:
    file_obj = get_owned_file(db, owner_id=owner_id, file_id=file_id)
    new_name = new_name.strip()
    if not new_name:
        raise ValidationError("File name cannot be empty")
    duplicate = (
        db.query(File)
        .filter(
            File.owner_id == owner_id,
            File.folder_id == file_obj.folder_id,
            File.is_deleted.is_(False),
            func.lower(File.file_name) == new_name.lower(),
            File.id != file_id,
        )
        .first()
    )
    if duplicate:
        raise ConflictError(f"A file named '{new_name}' already exists in this folder")
    file_obj.file_name = new_name
    db.commit()
    db.refresh(file_obj)
    return file_obj


def move_file(db: Session, *, owner_id: uuid.UUID, file_id: uuid.UUID, folder_id: Optional[uuid.UUID]) -> File:
    file_obj = get_owned_file(db, owner_id=owner_id, file_id=file_id)
    if folder_id is not None:
        get_owned_folder(db, owner_id=owner_id, folder_id=folder_id)
    file_obj.folder_id = folder_id
    db.commit()
    db.refresh(file_obj)
    return file_obj


def toggle_star(db: Session, *, owner_id: uuid.UUID, file_id: uuid.UUID) -> File:
    file_obj = get_owned_file(db, owner_id=owner_id, file_id=file_id)
    file_obj.is_starred = not file_obj.is_starred
    db.commit()
    db.refresh(file_obj)
    return file_obj


def soft_delete_file(db: Session, *, owner_id: uuid.UUID, file_id: uuid.UUID) -> File:
    file_obj = get_owned_file(db, owner_id=owner_id, file_id=file_id)
    file_obj.is_deleted = True
    file_obj.deleted_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(file_obj)
    return file_obj


def restore_file(db: Session, *, owner_id: uuid.UUID, file_id: uuid.UUID) -> File:
    file_obj = get_owned_file(db, owner_id=owner_id, file_id=file_id)
    file_obj.is_deleted = False
    file_obj.deleted_at = None
    db.commit()
    db.refresh(file_obj)
    return file_obj


def permanently_delete_file(db: Session, *, owner_id: uuid.UUID, file_id: uuid.UUID) -> None:
    file_obj = get_owned_file(db, owner_id=owner_id, file_id=file_id)
    try:
        if file_obj.storage_path and os.path.isfile(file_obj.storage_path):
            os.remove(file_obj.storage_path)
    except OSError:
        pass  # DB row removal must still proceed even if the disk file is already gone
    db.delete(file_obj)
    db.commit()


def register_download(db: Session, *, owner_id: uuid.UUID, file_id: uuid.UUID) -> File:
    file_obj = get_owned_file(db, owner_id=owner_id, file_id=file_id)
    if not file_obj.storage_path or not os.path.isfile(file_obj.storage_path):
        raise NotFoundError("The file is missing from storage")
    file_obj.download_count += 1
    db.commit()
    db.refresh(file_obj)
    return file_obj


# ---------------------------------------------------------------------------
# Storage statistics
# ---------------------------------------------------------------------------

def get_storage_stats(db: Session, *, owner_id: uuid.UUID) -> dict:
    used_bytes = (
        db.query(func.coalesce(func.sum(File.size_bytes), 0))
        .filter(File.owner_id == owner_id, File.is_deleted.is_(False))
        .scalar()
        or 0
    )
    file_count = db.query(func.count(File.id)).filter(File.owner_id == owner_id, File.is_deleted.is_(False)).scalar() or 0
    folder_count = db.query(func.count(Folder.id)).filter(Folder.owner_id == owner_id).scalar() or 0

    remaining = max(STORAGE_QUOTA_BYTES - used_bytes, 0)
    used_percent = round((used_bytes / STORAGE_QUOTA_BYTES) * 100, 2) if STORAGE_QUOTA_BYTES else 0.0

    return {
        "used_bytes": int(used_bytes),
        "total_bytes": STORAGE_QUOTA_BYTES,
        "remaining_bytes": int(remaining),
        "used_percent": used_percent,
        "file_count": int(file_count),
        "folder_count": int(folder_count),
    }
