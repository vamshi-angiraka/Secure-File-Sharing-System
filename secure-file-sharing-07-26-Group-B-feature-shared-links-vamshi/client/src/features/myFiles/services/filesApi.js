// Real HTTP client for the My Files screen. Every function here talks to
// the FastAPI backend in `server/src/files/` (mounted at /api/files and
// /api/folders) - there is no mock data or in-memory fallback here.
//
// Reuses the same API base URL and the same dev-auth bootstrap
// (`getOrCreateCurrentUserId`) already used by the Shared Links screen,
// rather than duplicating either.

import { API_BASE_URL } from "../../sharedLinks/services/sharedLinksApi";
import { getOrCreateCurrentUserId } from "../../sharedLinks/services/currentUser";

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function authHeaders(extra = {}) {
  const userId = await getOrCreateCurrentUserId(API_BASE_URL);
  return { "X-User-Id": userId, ...extra };
}

async function parseErrorMessage(res) {
  try {
    const body = await res.json();
    if (body?.message) return body.message;
  } catch {
    // not JSON - fall through
  }
  return `Request failed with status ${res.status}`;
}

async function request(path, { method = "GET", json, formData, headers = {} } = {}) {
  const finalHeaders = await authHeaders(headers);
  const init = { method, headers: finalHeaders };

  if (json !== undefined) {
    init.headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(json);
  } else if (formData !== undefined) {
    init.body = formData;
  }

  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, init);
  } catch {
    throw new ApiError(`Couldn't reach the backend. Is it running on ${API_BASE_URL}?`, 0);
  }

  if (!res.ok) {
    throw new ApiError(await parseErrorMessage(res), res.status);
  }
  if (res.status === 204) return null;
  return res.json();
}

// ---------------------------------------------------------------------------
// Mapping backend (snake_case) <-> frontend (camelCase)
// ---------------------------------------------------------------------------

function adaptFile(raw) {
  return {
    id: raw.id,
    folderId: raw.folder_id,
    folderName: raw.folder_name,
    name: raw.file_name,
    originalFilename: raw.original_filename,
    fileType: raw.file_type,
    contentType: raw.content_type,
    category: raw.category,
    sizeBytes: raw.size_bytes,
    isStarred: raw.is_starred,
    downloadCount: raw.download_count,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
}

function adaptFolder(raw) {
  return {
    id: raw.id,
    name: raw.name,
    fileCount: raw.file_count,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
}

function adaptStats(raw) {
  return {
    usedBytes: raw.used_bytes,
    totalBytes: raw.total_bytes,
    remainingBytes: raw.remaining_bytes,
    usedPercent: raw.used_percent,
    fileCount: raw.file_count,
    folderCount: raw.folder_count,
  };
}

// ---------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------

export async function uploadFile(file, folderId, onEachDone) {
  const formData = new FormData();
  formData.append("upload", file);
  const query = folderId ? `?folder_id=${encodeURIComponent(folderId)}` : "";
  const res = await request(`/api/files${query}`, { method: "POST", formData });
  const adapted = adaptFile(res.data);
  onEachDone?.(adapted);
  return adapted;
}

export async function listFiles({ search, folderId, category, starred, trashed, sortBy, page, pageSize }) {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (folderId) params.set("folder_id", folderId);
  if (category && category !== "all") params.set("category", category);
  if (starred) params.set("starred", "true");
  if (trashed) params.set("trashed", "true");
  params.set("sort", sortBy || "created");
  params.set("page", String(page));
  params.set("page_size", String(pageSize));

  const res = await request(`/api/files?${params.toString()}`);
  return { files: res.data.map(adaptFile), pagination: res.pagination };
}

export async function getStats() {
  const res = await request("/api/files/stats");
  return adaptStats(res.data);
}

export async function renameFile(id, fileName) {
  const res = await request(`/api/files/${id}`, { method: "PATCH", json: { file_name: fileName } });
  return adaptFile(res.data);
}

export async function moveFile(id, folderId) {
  const res = await request(`/api/files/${id}/move`, { method: "POST", json: { folder_id: folderId } });
  return adaptFile(res.data);
}

export async function toggleStar(id) {
  const res = await request(`/api/files/${id}/star`, { method: "POST" });
  return adaptFile(res.data);
}

export async function trashFile(id) {
  await request(`/api/files/${id}`, { method: "DELETE" });
}

export async function permanentlyDeleteFile(id) {
  await request(`/api/files/${id}?permanent=true`, { method: "DELETE" });
}

export async function restoreFile(id) {
  const res = await request(`/api/files/${id}/restore`, { method: "POST" });
  return adaptFile(res.data);
}

export async function downloadFile(id, fileName) {
  const headers = await authHeaders();
  const res = await fetch(`${API_BASE_URL}/api/files/${id}/download`, { headers });
  if (!res.ok) throw new ApiError(await parseErrorMessage(res), res.status);
  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName || "download";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Folders
// ---------------------------------------------------------------------------

export async function listFolders() {
  const res = await request("/api/folders");
  return res.data.map(adaptFolder);
}

export async function createFolder(name) {
  const res = await request("/api/folders", { method: "POST", json: { name } });
  return adaptFolder(res.data);
}

export async function renameFolder(id, name) {
  const res = await request(`/api/folders/${id}`, { method: "PATCH", json: { name } });
  return adaptFolder(res.data);
}

export async function deleteFolder(id) {
  await request(`/api/folders/${id}`, { method: "DELETE" });
}

// ---------------------------------------------------------------------------
// Shared Links integration - reuses the existing (unmodified) Shared Links
// backend module. No duplicate shared-link implementation lives here.
// ---------------------------------------------------------------------------

export async function createSharedLinkForFile({ fileId, recipientEmail, access, expiresAt, password, allowDownload }) {
  const res = await request("/shared-links", {
    method: "POST",
    json: {
      file_id: fileId,
      recipient_email: recipientEmail,
      permission: access,
      expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
      password: password || null,
      allow_download: !!allowDownload,
    },
  });
  return res.data;
}

export { ApiError };
