import React, { useState } from "react";
import { FolderIcon, StarIcon, TrashIcon } from "../../../layout/icons";
import { FolderPlusIcon } from "./icons";
import StorageWidget from "./StorageWidget";

export default function FoldersPanel({
  folders, stats,
  activeFolderId, starredOnly, trashedOnly,
  onSelectFolder, onSelectStarred, onSelectTrash,
  onCreateFolder, onRenameFolder, onDeleteFolder,
}) {
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");

  const isAllActive = !starredOnly && !trashedOnly && activeFolderId === null;

  async function handleCreateSubmit(e) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    await onCreateFolder(name);
    setNewName("");
    setIsCreating(false);
  }

  async function handleRenameSubmit(e, folderId) {
    e.preventDefault();
    const name = editName.trim();
    if (name) await onRenameFolder(folderId, name);
    setEditingId(null);
  }

  return (
    <aside className="folders-panel">
      <p className="folders-panel__heading">FOLDERS</p>

      <button
        type="button"
        className={`folders-panel__item${isAllActive ? " folders-panel__item--active" : ""}`}
        onClick={onSelectFolder && (() => onSelectFolder(null))}
      >
        <FolderIcon width={16} height={16} />
        <span>All files</span>
      </button>

      <button
        type="button"
        className={`folders-panel__item${starredOnly ? " folders-panel__item--active" : ""}`}
        onClick={onSelectStarred}
      >
        <StarIcon width={16} height={16} />
        <span>Starred</span>
      </button>

      <div className="folders-panel__list">
        {folders.map((folder) => (
          <div key={folder.id} className="folders-panel__row">
            {editingId === folder.id ? (
              <form onSubmit={(e) => handleRenameSubmit(e, folder.id)} className="folders-panel__rename-form">
                <input
                  autoFocus
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onBlur={() => setEditingId(null)}
                  className="folders-panel__rename-input"
                />
              </form>
            ) : (
              <button
                type="button"
                className={`folders-panel__item${activeFolderId === folder.id ? " folders-panel__item--active" : ""}`}
                onClick={() => onSelectFolder(folder.id)}
                onDoubleClick={() => { setEditingId(folder.id); setEditName(folder.name); }}
                title="Click to open, double-click to rename"
              >
                <FolderIcon width={16} height={16} />
                <span className="folders-panel__name">{folder.name}</span>
                <span className="folders-panel__count">{folder.fileCount}</span>
              </button>
            )}
            <button
              type="button"
              className="folders-panel__delete"
              aria-label={`Delete folder ${folder.name}`}
              onClick={() => onDeleteFolder(folder.id)}
            >
              ×
            </button>
          </div>
        ))}
      </div>

      {isCreating ? (
        <form onSubmit={handleCreateSubmit} className="folders-panel__new-form">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onBlur={() => { if (!newName.trim()) setIsCreating(false); }}
            placeholder="Folder name"
            className="folders-panel__rename-input"
          />
        </form>
      ) : (
        <button type="button" className="folders-panel__new-btn" onClick={() => setIsCreating(true)}>
          <FolderPlusIcon width={16} height={16} /> New folder
        </button>
      )}

      <button
        type="button"
        className={`folders-panel__item folders-panel__item--trash${trashedOnly ? " folders-panel__item--active" : ""}`}
        onClick={onSelectTrash}
      >
        <TrashIcon width={16} height={16} />
        <span>Trash</span>
      </button>

      <div className="folders-panel__spacer" />
      <StorageWidget stats={stats} />
    </aside>
  );
}
