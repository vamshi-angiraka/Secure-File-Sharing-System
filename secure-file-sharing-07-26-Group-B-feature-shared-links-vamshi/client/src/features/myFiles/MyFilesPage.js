import React, { useCallback, useRef, useState } from "react";
import useMyFiles from "./hooks/useMyFiles";
import useToast from "../sharedLinks/hooks/useToast";
import ToastContainer from "../sharedLinks/components/Toast";
import Pagination from "../sharedLinks/components/Pagination";

import FilesHeader from "./components/FilesHeader";
import FoldersPanel from "./components/FoldersPanel";
import CategoryTabs from "./components/CategoryTabs";
import FilesTable from "./components/FilesTable";
import FilesEmptyState from "./components/FilesEmptyState";
import RenameFileModal from "./components/RenameFileModal";
import MoveFileModal from "./components/MoveFileModal";
import ShareFileModal from "./components/ShareFileModal";
import ConfirmDeleteModal from "./components/ConfirmDeleteModal";
import { UploadCloudIcon } from "./components/icons";

import "./MyFiles.css";

const PAGE_SIZE = 10;

export default function MyFilesPage() {
  const my = useMyFiles();
  const { toasts, showToast, dismiss } = useToast();

  const [selectedIds, setSelectedIds] = useState(new Set());
  const [isUploading, setIsUploading] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);
  const dragCounter = useRef(0);

  const [renameTarget, setRenameTarget] = useState(null);
  const [moveTarget, setMoveTarget] = useState(null);
  const [shareTarget, setShareTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null); // { file, permanent }

  const handleUpload = useCallback(async (fileList) => {
    setIsUploading(true);
    try {
      await my.upload(fileList);
      showToast(`Uploaded ${fileList.length} file${fileList.length > 1 ? "s" : ""}`, "success");
    } catch (err) {
      showToast(err.message || "Upload failed", "error");
    } finally {
      setIsUploading(false);
    }
  }, [my, showToast]);

  const withToast = useCallback((fn, successMessage) => async (...args) => {
    try {
      const result = await fn(...args);
      if (successMessage) showToast(successMessage, "success");
      return result;
    } catch (err) {
      showToast(err.message || "Something went wrong", "error");
      throw err;
    }
  }, [showToast]);

  function toggleSelect(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleSelectAll(checked) {
    setSelectedIds(checked ? new Set(my.files.map((f) => f.id)) : new Set());
  }

  async function handleBulkTrash() {
    const ids = Array.from(selectedIds);
    try {
      for (const id of ids) await my.trash(id);
      showToast(`Moved ${ids.length} file${ids.length > 1 ? "s" : ""} to trash`, "success");
      setSelectedIds(new Set());
    } catch (err) {
      showToast(err.message || "Couldn't delete selected files", "error");
    }
  }

  function handleDragEnter(e) {
    e.preventDefault();
    dragCounter.current += 1;
    setIsDragActive(true);
  }
  function handleDragLeave(e) {
    e.preventDefault();
    dragCounter.current -= 1;
    if (dragCounter.current <= 0) setIsDragActive(false);
  }
  function handleDragOver(e) { e.preventDefault(); }
  function handleDrop(e) {
    e.preventDefault();
    dragCounter.current = 0;
    setIsDragActive(false);
    if (e.dataTransfer.files?.length) handleUpload(e.dataTransfer.files);
  }

  return (
    <div
      className="my-files-page"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {isDragActive && (
        <div className="my-files-page__dropzone-overlay">
          <UploadCloudIcon width={40} height={40} />
          <p>Drop files to upload</p>
        </div>
      )}

      <FilesHeader
        searchQuery={my.searchQuery}
        onSearchChange={my.updateSearch}
        onUpload={handleUpload}
        isUploading={isUploading}
      />

      <div className="my-files-page__body">
        <FoldersPanel
          folders={my.folders}
          stats={my.stats}
          activeFolderId={my.activeFolderId}
          starredOnly={my.starredOnly}
          trashedOnly={my.trashedOnly}
          onSelectFolder={my.selectFolder}
          onSelectStarred={my.selectStarred}
          onSelectTrash={my.selectTrash}
          onCreateFolder={withToast(my.createFolder, "Folder created")}
          onRenameFolder={withToast(my.renameFolder, "Folder renamed")}
          onDeleteFolder={withToast(my.deleteFolder, "Folder deleted")}
        />

        <main className="my-files-page__main">
          {!my.trashedOnly && !my.starredOnly && (
            <CategoryTabs active={my.activeCategory} onChange={my.updateCategory} />
          )}

          {selectedIds.size > 0 && (
            <div className="bulk-bar">
              <span>{selectedIds.size} selected</span>
              <div className="bulk-bar__actions">
                {!my.trashedOnly && (
                  <button type="button" className="btn btn--danger btn--small" onClick={handleBulkTrash}>
                    Move to trash
                  </button>
                )}
                <button type="button" className="btn btn--ghost btn--small" onClick={() => setSelectedIds(new Set())}>
                  Clear
                </button>
              </div>
            </div>
          )}

          {my.error && <p className="form-field__error">{my.error}</p>}

          {my.isLoading ? (
            <div className="files-table__loading">Loading files…</div>
          ) : my.files.length === 0 ? (
            <FilesEmptyState
              trashedOnly={my.trashedOnly}
              hasActiveFilters={my.hasActiveFilters}
              onClearFilters={my.clearFilters}
              onUploadClick={() => document.querySelector('input[type="file"]')?.click()}
            />
          ) : (
            <>
              <FilesTable
                files={my.files}
                sortBy={my.sortBy}
                onSortChange={my.updateSort}
                selectedIds={selectedIds}
                onToggleSelect={toggleSelect}
                onToggleSelectAll={toggleSelectAll}
                trashedOnly={my.trashedOnly}
                onToggleStar={withToast(my.star)}
                onRename={setRenameTarget}
                onMove={setMoveTarget}
                onShare={setShareTarget}
                onDownload={withToast((f) => my.download(f.id, f.name))}
                onTrash={(f) => setDeleteTarget({ file: f, permanent: false })}
                onRestore={withToast((f) => my.restore(f.id), "File restored")}
                onPermanentlyDelete={(f) => setDeleteTarget({ file: f, permanent: true })}
              />
              <Pagination
                page={my.page}
                totalPages={my.totalPages}
                totalCount={my.totalCount}
                pageSize={PAGE_SIZE}
                onChange={my.setPage}
              />
            </>
          )}
        </main>
      </div>

      {renameTarget && (
        <RenameFileModal
          file={renameTarget}
          onClose={() => setRenameTarget(null)}
          onSubmit={(name) => withToast(() => my.rename(renameTarget.id, name), "File renamed")()}
        />
      )}

      {moveTarget && (
        <MoveFileModal
          file={moveTarget}
          folders={my.folders}
          onClose={() => setMoveTarget(null)}
          onSubmit={(folderId) => withToast(() => my.move(moveTarget.id, folderId), "File moved")()}
        />
      )}

      {shareTarget && (
        <ShareFileModal
          file={shareTarget}
          onClose={() => setShareTarget(null)}
          onSubmit={(form) => my.createSharedLink({
            fileId: shareTarget.id,
            recipientEmail: form.recipientEmail,
            access: form.access,
            expiresAt: form.expiresAt,
            password: form.password,
            allowDownload: form.allowDownload,
          })}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          file={deleteTarget.file}
          permanent={deleteTarget.permanent}
          onClose={() => setDeleteTarget(null)}
          onConfirm={withToast(
            () => deleteTarget.permanent
              ? my.permanentlyDelete(deleteTarget.file.id)
              : my.trash(deleteTarget.file.id),
            deleteTarget.permanent ? "File permanently deleted" : "File moved to trash"
          )}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}
