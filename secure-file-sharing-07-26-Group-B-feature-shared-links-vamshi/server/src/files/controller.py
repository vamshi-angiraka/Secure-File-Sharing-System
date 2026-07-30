"""
"My Files" module API routes.

Mounted under `/api/files` and `/api/folders` (distinct from the temporary
`/files` dev-testing routes already in `src.shared_links.controller` — this
avoids any duplicate/clashing route paths while that dev-only stand-in is
still in the codebase). Every file this module creates is a real `File` row
that `src.shared_links` already knows how to attach a shared link to, since
it's the exact same `files` table / entity.

Route summary
-------------
POST   /api/files                     upload a file (multipart)
GET    /api/files                     search/filter/sort/paginate
GET    /api/files/stats               storage usage stats
GET    /api/files/{id}                get one file's details
PATCH  /api/files/{id}                rename
POST   /api/files/{id}/star           toggle starred
POST   /api/files/{id}/move           move to a (different) folder
GET    /api/files/{id}/download       download the actual file bytes
DELETE /api/files/{id}                soft delete (?permanent=true to purge)
POST   /api/files/{id}/restore        restore out of trash

POST   /api/folders                   create
GET    /api/folders                   list (with per-folder file counts)
PATCH  /api/folders/{id}              rename
DELETE /api/folders/{id}              delete (files inside become unassigned)
"""
import uuid
from typing import Annotated, Optional

from fastapi import APIRouter, Depends, File as FastAPIFile, Query, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from src.database.core import get_db
from src.files import service
from src.files.constants import DEFAULT_PAGE_SIZE, SortField, categorize
from src.files.models import (
    ApiResponse,
    FileMoveRequest,
    FileRead,
    FileRenameRequest,
    FolderCreate,
    FolderRead,
    FolderRename,
    PaginatedResponse,
    StorageStats,
)
from src.shared_links.dependencies import get_current_user_id
from src.shared_links.utils import build_pagination_meta

router = APIRouter(prefix="/api/files", tags=["Files"])
folder_router = APIRouter(prefix="/api/folders", tags=["Folders"])


def _serialize_file(f) -> FileRead:
    return FileRead(
        id=f.id,
        owner_id=f.owner_id,
        folder_id=f.folder_id,
        folder_name=f.folder.name if f.folder else None,
        file_name=f.file_name,
        original_filename=f.original_filename,
        file_type=f.file_type,
        content_type=f.content_type,
        category=categorize(f.file_type),
        size_bytes=f.size_bytes,
        checksum=f.checksum,
        storage_provider=f.storage_provider,
        is_starred=f.is_starred,
        download_count=f.download_count,
        created_at=f.created_at,
        updated_at=f.updated_at,
    )


def _serialize_folder(folder, file_count: int) -> FolderRead:
    return FolderRead(
        id=folder.id, name=folder.name, file_count=file_count,
        created_at=folder.created_at, updated_at=folder.updated_at,
    )


# ---------------------------------------------------------------------------
# Upload / list / stats
# ---------------------------------------------------------------------------

@router.post("", response_model=ApiResponse[FileRead], status_code=201, summary="Upload a file")
def upload_file(
    owner_id: Annotated[uuid.UUID, Depends(get_current_user_id)],
    db: Annotated[Session, Depends(get_db)],
    upload: UploadFile = FastAPIFile(...),
    folder_id: Optional[uuid.UUID] = Query(default=None),
):
    file_obj = service.upload_file(db, owner_id=owner_id, upload=upload, folder_id=folder_id)
    return ApiResponse(message="File uploaded", data=_serialize_file(file_obj))


@router.get("", response_model=PaginatedResponse[FileRead], summary="Search/filter/sort/paginate files")
def list_files(
    owner_id: Annotated[uuid.UUID, Depends(get_current_user_id)],
    db: Annotated[Session, Depends(get_db)],
    search: Optional[str] = Query(default=None),
    folder_id: Optional[uuid.UUID] = Query(default=None),
    category: Optional[str] = Query(default=None),
    starred: bool = Query(default=False),
    trashed: bool = Query(default=False),
    sort: SortField = Query(default=SortField.CREATED),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=DEFAULT_PAGE_SIZE, ge=1, le=100),
):
    files, total = service.list_files(
        db, owner_id=owner_id, search=search, folder_id=folder_id, category=category,
        starred_only=starred, include_deleted=trashed, sort_by=sort, page=page, page_size=page_size,
    )
    return PaginatedResponse(data=[_serialize_file(f) for f in files], pagination=build_pagination_meta(page, page_size, total))


@router.get("/stats", response_model=ApiResponse[StorageStats], summary="Storage usage stats")
def get_stats(owner_id: Annotated[uuid.UUID, Depends(get_current_user_id)], db: Annotated[Session, Depends(get_db)]):
    stats = service.get_storage_stats(db, owner_id=owner_id)
    return ApiResponse(data=StorageStats(**stats))


@router.get("/{file_id}", response_model=ApiResponse[FileRead], summary="Get one file's details")
def get_file(file_id: uuid.UUID, owner_id: Annotated[uuid.UUID, Depends(get_current_user_id)], db: Annotated[Session, Depends(get_db)]):
    file_obj = service.get_owned_file(db, owner_id=owner_id, file_id=file_id)
    return ApiResponse(data=_serialize_file(file_obj))


@router.get("/{file_id}/download", summary="Download the file's bytes")
def download_file(file_id: uuid.UUID, owner_id: Annotated[uuid.UUID, Depends(get_current_user_id)], db: Annotated[Session, Depends(get_db)]):
    file_obj = service.register_download(db, owner_id=owner_id, file_id=file_id)
    return FileResponse(
        path=file_obj.storage_path,
        filename=file_obj.file_name,
        media_type=file_obj.content_type or "application/octet-stream",
    )


@router.patch("/{file_id}", response_model=ApiResponse[FileRead], summary="Rename a file")
def rename_file(
    file_id: uuid.UUID, payload: FileRenameRequest,
    owner_id: Annotated[uuid.UUID, Depends(get_current_user_id)], db: Annotated[Session, Depends(get_db)],
):
    file_obj = service.rename_file(db, owner_id=owner_id, file_id=file_id, new_name=payload.file_name)
    return ApiResponse(message="File renamed", data=_serialize_file(file_obj))


@router.post("/{file_id}/star", response_model=ApiResponse[FileRead], summary="Toggle starred")
def toggle_star(file_id: uuid.UUID, owner_id: Annotated[uuid.UUID, Depends(get_current_user_id)], db: Annotated[Session, Depends(get_db)]):
    file_obj = service.toggle_star(db, owner_id=owner_id, file_id=file_id)
    return ApiResponse(message="Updated", data=_serialize_file(file_obj))


@router.post("/{file_id}/move", response_model=ApiResponse[FileRead], summary="Move to a folder")
def move_file(
    file_id: uuid.UUID, payload: FileMoveRequest,
    owner_id: Annotated[uuid.UUID, Depends(get_current_user_id)], db: Annotated[Session, Depends(get_db)],
):
    file_obj = service.move_file(db, owner_id=owner_id, file_id=file_id, folder_id=payload.folder_id)
    return ApiResponse(message="File moved", data=_serialize_file(file_obj))


@router.post("/{file_id}/restore", response_model=ApiResponse[FileRead], summary="Restore from trash")
def restore_file(file_id: uuid.UUID, owner_id: Annotated[uuid.UUID, Depends(get_current_user_id)], db: Annotated[Session, Depends(get_db)]):
    file_obj = service.restore_file(db, owner_id=owner_id, file_id=file_id)
    return ApiResponse(message="File restored", data=_serialize_file(file_obj))


@router.delete("/{file_id}", response_model=ApiResponse[None], summary="Delete (soft, or permanent with ?permanent=true)")
def delete_file(
    file_id: uuid.UUID, owner_id: Annotated[uuid.UUID, Depends(get_current_user_id)], db: Annotated[Session, Depends(get_db)],
    permanent: bool = Query(default=False),
):
    if permanent:
        service.permanently_delete_file(db, owner_id=owner_id, file_id=file_id)
        return ApiResponse(message="File permanently deleted", data=None)
    service.soft_delete_file(db, owner_id=owner_id, file_id=file_id)
    return ApiResponse(message="File moved to trash", data=None)


# ---------------------------------------------------------------------------
# Folders
# ---------------------------------------------------------------------------

@folder_router.post("", response_model=ApiResponse[FolderRead], status_code=201, summary="Create a folder")
def create_folder(payload: FolderCreate, owner_id: Annotated[uuid.UUID, Depends(get_current_user_id)], db: Annotated[Session, Depends(get_db)]):
    folder = service.create_folder(db, owner_id=owner_id, name=payload.name)
    return ApiResponse(message="Folder created", data=_serialize_folder(folder, 0))


@folder_router.get("", response_model=ApiResponse[list[FolderRead]], summary="List folders with file counts")
def list_folders(owner_id: Annotated[uuid.UUID, Depends(get_current_user_id)], db: Annotated[Session, Depends(get_db)]):
    rows = service.list_folders(db, owner_id=owner_id)
    return ApiResponse(data=[_serialize_folder(folder, count) for folder, count in rows])


@folder_router.patch("/{folder_id}", response_model=ApiResponse[FolderRead], summary="Rename a folder")
def rename_folder(
    folder_id: uuid.UUID, payload: FolderRename,
    owner_id: Annotated[uuid.UUID, Depends(get_current_user_id)], db: Annotated[Session, Depends(get_db)],
):
    folder = service.rename_folder(db, owner_id=owner_id, folder_id=folder_id, name=payload.name)
    counts = dict((f.id, c) for f, c in service.list_folders(db, owner_id=owner_id))
    return ApiResponse(message="Folder renamed", data=_serialize_folder(folder, counts.get(folder.id, 0)))


@folder_router.delete("/{folder_id}", response_model=ApiResponse[None], summary="Delete a folder")
def delete_folder(folder_id: uuid.UUID, owner_id: Annotated[uuid.UUID, Depends(get_current_user_id)], db: Annotated[Session, Depends(get_db)]):
    service.delete_folder(db, owner_id=owner_id, folder_id=folder_id)
    return ApiResponse(message="Folder deleted", data=None)
