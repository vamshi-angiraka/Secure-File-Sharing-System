"""
Constants and environment-driven configuration for the "My Files" module.

Follows the same conventions as `src.shared_links.constants` /
`src.shared_links.dev_data_service` (e.g. `UPLOAD_DIR`, `MAX_UPLOAD_SIZE_MB`
are the exact same env vars already documented in `server/.env.example`).
"""
import os
from enum import Enum

UPLOAD_DIR = os.getenv("UPLOAD_DIR", "./uploads")
MAX_UPLOAD_SIZE_BYTES = int(os.getenv("MAX_UPLOAD_SIZE_MB", "50")) * 1024 * 1024

# Total storage quota per user, used for the "Storage" widget (Used / Total
# / Remaining). Configurable via env so it isn't a hardcoded magic number.
STORAGE_QUOTA_GB = float(os.getenv("STORAGE_QUOTA_GB", "5"))
STORAGE_QUOTA_BYTES = int(STORAGE_QUOTA_GB * 1024 * 1024 * 1024)

DEFAULT_PAGE_SIZE = 10

# Extensions rejected outright regardless of MIME type (executables/scripts).
BLOCKED_EXTENSIONS = {
    "exe", "bat", "cmd", "sh", "msi", "com", "scr", "vbs", "js", "jar", "ps1",
}


class FileCategory(str, Enum):
    DOCUMENTS = "Documents"
    IMAGES = "Images"
    VIDEOS = "Videos"
    AUDIO = "Audio"
    ARCHIVES = "Archives"
    CODE = "Code"
    SPREADSHEETS = "Spreadsheets"
    OTHER = "Other"


_EXTENSION_CATEGORY_MAP = {
    "pdf": FileCategory.DOCUMENTS, "doc": FileCategory.DOCUMENTS, "docx": FileCategory.DOCUMENTS,
    "txt": FileCategory.DOCUMENTS, "rtf": FileCategory.DOCUMENTS, "odt": FileCategory.DOCUMENTS,
    "xls": FileCategory.SPREADSHEETS, "xlsx": FileCategory.SPREADSHEETS, "csv": FileCategory.SPREADSHEETS,
    "ppt": FileCategory.DOCUMENTS, "pptx": FileCategory.DOCUMENTS,
    "jpg": FileCategory.IMAGES, "jpeg": FileCategory.IMAGES, "png": FileCategory.IMAGES,
    "gif": FileCategory.IMAGES, "svg": FileCategory.IMAGES, "webp": FileCategory.IMAGES, "bmp": FileCategory.IMAGES,
    "mp4": FileCategory.VIDEOS, "mov": FileCategory.VIDEOS, "avi": FileCategory.VIDEOS, "mkv": FileCategory.VIDEOS,
    "mp3": FileCategory.AUDIO, "wav": FileCategory.AUDIO, "flac": FileCategory.AUDIO, "aac": FileCategory.AUDIO,
    "zip": FileCategory.ARCHIVES, "rar": FileCategory.ARCHIVES, "tar": FileCategory.ARCHIVES,
    "gz": FileCategory.ARCHIVES, "7z": FileCategory.ARCHIVES,
    "py": FileCategory.CODE, "js": FileCategory.CODE, "ts": FileCategory.CODE, "java": FileCategory.CODE,
    "json": FileCategory.CODE, "html": FileCategory.CODE, "css": FileCategory.CODE, "sql": FileCategory.CODE,
}


def categorize(extension: str) -> str:
    return _EXTENSION_CATEGORY_MAP.get((extension or "").lower(), FileCategory.OTHER).value


class SortField(str, Enum):
    NAME = "name"
    SIZE = "size"
    MODIFIED = "modified"
    CREATED = "created"
