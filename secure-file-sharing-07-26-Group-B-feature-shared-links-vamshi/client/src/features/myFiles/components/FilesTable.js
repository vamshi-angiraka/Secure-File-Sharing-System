import React from "react";
import FileTypeIcon from "./FileTypeIcon";
import FileActionMenu from "./FileActionMenu";
import { StarIcon } from "../../../layout/icons";
import { StarFilledIcon } from "./icons";
import { formatBytes, formatRelativeDate } from "../utils/format";

const SORTABLE_COLUMNS = [
  { key: "name", label: "Name" },
  { key: "modified", label: "Modified" },
  { key: "size", label: "Size" },
];

export default function FilesTable({
  files, sortBy, onSortChange,
  selectedIds, onToggleSelect, onToggleSelectAll,
  trashedOnly,
  onRename, onMove, onDownload, onShare, onTrash, onRestore, onPermanentlyDelete, onToggleStar,
}) {
  const allSelected = files.length > 0 && files.every((f) => selectedIds.has(f.id));

  return (
    <div className="files-table__wrapper">
      <table className="files-table">
        <thead>
          <tr>
            <th className="files-table__checkbox-col">
              <input type="checkbox" checked={allSelected} onChange={(e) => onToggleSelectAll(e.target.checked)} />
            </th>
            {SORTABLE_COLUMNS.map((col) => (
              <th
                key={col.key}
                className={`files-table__sortable${sortBy === col.key ? " files-table__sortable--active" : ""}`}
                onClick={() => onSortChange(col.key)}
              >
                {col.label}
              </th>
            ))}
            <th>Category</th>
            <th>Folder</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {files.map((file) => (
            <tr key={file.id} className={selectedIds.has(file.id) ? "files-table__row--selected" : ""}>
              <td>
                <input
                  type="checkbox"
                  checked={selectedIds.has(file.id)}
                  onChange={() => onToggleSelect(file.id)}
                />
              </td>
              <td>
                <div className="files-table__name-cell">
                  <FileTypeIcon category={file.category} className="files-table__file-icon" />
                  <div>
                    <div className="files-table__file-name">{file.name}</div>
                    <div className="files-table__file-meta">
                      {file.fileType?.toUpperCase()} {file.downloadCount > 0 ? `· ${file.downloadCount} dl` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="files-table__star-btn"
                    aria-label={file.isStarred ? "Unstar" : "Star"}
                    onClick={() => onToggleStar(file.id)}
                  >
                    {file.isStarred ? (
                      <StarFilledIcon width={16} height={16} className="files-table__star-icon--filled" />
                    ) : (
                      <StarIcon width={16} height={16} className="files-table__star-icon" />
                    )}
                  </button>
                </div>
              </td>
              <td className="files-table__muted">{formatRelativeDate(file.updatedAt)}</td>
              <td className="files-table__muted">{formatBytes(file.sizeBytes)}</td>
              <td><span className="badge">{file.category}</span></td>
              <td className="files-table__muted">{file.folderName || "—"}</td>
              <td>
                <FileActionMenu
                  file={file}
                  trashedOnly={trashedOnly}
                  onRename={onRename}
                  onMove={onMove}
                  onDownload={onDownload}
                  onShare={onShare}
                  onTrash={onTrash}
                  onRestore={onRestore}
                  onPermanentlyDelete={onPermanentlyDelete}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
