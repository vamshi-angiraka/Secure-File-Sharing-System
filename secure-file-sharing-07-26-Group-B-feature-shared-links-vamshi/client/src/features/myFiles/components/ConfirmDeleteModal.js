import React, { useState } from "react";
import ModalShell from "../../sharedLinks/components/ModalShell";

export default function ConfirmDeleteModal({ file, permanent, onClose, onConfirm }) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);

  async function handleConfirm() {
    setIsSaving(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(err.message || "Couldn't complete this action");
      setIsSaving(false);
    }
  }

  return (
    <ModalShell
      title={permanent ? "Delete permanently" : "Move to trash"}
      onClose={onClose}
      labelledBy="confirm-delete-title"
      footer={(
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={isSaving}>Cancel</button>
          <button type="button" className="btn btn--danger" onClick={handleConfirm} disabled={isSaving}>
            {isSaving ? "Working…" : permanent ? "Delete forever" : "Move to trash"}
          </button>
        </>
      )}
    >
      <p>
        {permanent
          ? <>This will permanently delete <strong>{file.name}</strong>, including the file on disk. This cannot be undone.</>
          : <><strong>{file.name}</strong> will be moved to Trash. You can restore it later.</>}
      </p>
      {error && <p className="form-field__error">{error}</p>}
    </ModalShell>
  );
}
