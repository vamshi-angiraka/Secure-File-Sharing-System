import React, { useState } from "react";
import ModalShell from "../../sharedLinks/components/ModalShell";

export default function MoveFileModal({ file, folders, onClose, onSubmit }) {
  const [folderId, setFolderId] = useState(file.folderId || "");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      await onSubmit(folderId || null);
      onClose();
    } catch (err) {
      setError(err.message || "Couldn't move file");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <ModalShell title={`Move "${file.name}"`} onClose={onClose} labelledBy="move-file-title">
      <form onSubmit={handleSubmit}>
        <label className="form-field">
          <span className="form-field__label">Destination folder</span>
          <select className="form-field__input" value={folderId} onChange={(e) => setFolderId(e.target.value)}>
            <option value="">Unassigned (no folder)</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </label>
        {error && <p className="form-field__error">{error}</p>}
        <div className="modal__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={isSaving}>
            {isSaving ? "Moving…" : "Move"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
