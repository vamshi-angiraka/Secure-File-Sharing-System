"""
Pydantic request/response schemas for the "My Files" module.

(Named `models.py` to match this project's existing convention — see
`src/shared_links/models.py` — these are Pydantic schemas, not the
SQLAlchemy ORM models, which live under `src/entities/`.)

`ApiResponse` / `PaginatedResponse` / `PaginationMeta` are intentionally
*reused* from `src.shared_links.models` rather than redefined here — that
module's own docstring invites this ("other modules are welcome to reuse
this same shape for consistency"), and it keeps the response envelope
identical across every screen instead of creating a duplicate shape.
"""
import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

from src.shared_links.models import ApiResponse, PaginatedResponse, PaginationMeta  # noqa: F401 (re-exported)

__all__ = [
    "ApiResponse", "PaginatedResponse", "PaginationMeta",
    "FolderCreate", "FolderRename", "FolderRead",
    "FileRead", "FileRenameRequest", "FileMoveRequest", "StorageStats",
]


# ---------------------------------------------------------------------------
# Folders
# ---------------------------------------------------------------------------

class FolderCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)


class FolderRename(BaseModel):
    name: str = Field(min_length=1, max_length=255)


class FolderRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    file_count: int = 0
    created_at: datetime
    updated_at: datetime


# ---------------------------------------------------------------------------
# Files
# ---------------------------------------------------------------------------

class FileRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    owner_id: uuid.UUID
    folder_id: Optional[uuid.UUID]
    folder_name: Optional[str] = None

    file_name: str
    original_filename: Optional[str] = None
    file_type: str
    content_type: Optional[str] = None
    category: str

    size_bytes: int
    checksum: Optional[str] = None
    storage_provider: str

    is_starred: bool
    download_count: int

    created_at: datetime
    updated_at: datetime


class FileRenameRequest(BaseModel):
    file_name: str = Field(min_length=1, max_length=500)


class FileMoveRequest(BaseModel):
    folder_id: Optional[uuid.UUID] = None


class StorageStats(BaseModel):
    used_bytes: int
    total_bytes: int
    remaining_bytes: int
    used_percent: float
    file_count: int
    folder_count: int
