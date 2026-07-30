import React, { useState } from "react";
import ModalShell from "../../sharedLinks/components/ModalShell";

export default function RenameFileModal({ file, onClose, onSubmit }) {
  const [name, setName] = useState(file.name);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) { setError("Name cannot be empty"); return; }
    setIsSaving(true);
    setError(null);
    try {
      await onSubmit(trimmed);
      onClose();
    } catch (err) {
      setError(err.message || "Couldn't rename file");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <ModalShell title="Rename file" onClose={onClose} labelledBy="rename-file-title">
      <form onSubmit={handleSubmit}>
        <label className="form-field">
          <span className="form-field__label">File name</span>
          <input
            autoFocus
            className="form-field__input"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {error && <p className="form-field__error">{error}</p>}
        <div className="modal__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={isSaving}>
            {isSaving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
