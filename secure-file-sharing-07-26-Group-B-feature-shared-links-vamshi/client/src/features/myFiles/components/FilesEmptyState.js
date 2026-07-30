import React from "react";
import { FolderIcon } from "../../../layout/icons";

export default function FilesEmptyState({ trashedOnly, hasActiveFilters, onClearFilters, onUploadClick }) {
  if (trashedOnly) {
    return (
      <div className="empty-state">
        <FolderIcon width={32} height={32} />
        <p className="empty-state__title">Trash is empty</p>
        <p className="empty-state__subtitle">Files you delete will show up here.</p>
      </div>
    );
  }

  if (hasActiveFilters) {
    return (
      <div className="empty-state">
        <FolderIcon width={32} height={32} />
        <p className="empty-state__title">No files match your filters</p>
        <button type="button" className="btn btn--ghost" onClick={onClearFilters}>Clear filters</button>
      </div>
    );
  }

  return (
    <div className="empty-state">
      <FolderIcon width={32} height={32} />
      <p className="empty-state__title">No files yet</p>
      <p className="empty-state__subtitle">Upload your first file to get started.</p>
      <button type="button" className="btn btn--primary" onClick={onUploadClick}>Upload a file</button>
    </div>
  );
}
