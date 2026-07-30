import React, { useState } from "react";
import ModalShell from "../../sharedLinks/components/ModalShell";

const initialForm = {
  recipientEmail: "",
  access: "view",
  expiresAt: "",
  password: "",
  allowDownload: false,
};

export default function ShareFileModal({ file, onClose, onSubmit }) {
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [shareUrl, setShareUrl] = useState(null);

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  function validate() {
    const errs = {};
    if (!form.recipientEmail.trim()) {
      errs.recipientEmail = "Recipient email is required.";
    } else if (!/^\S+@\S+\.\S+$/.test(form.recipientEmail)) {
      errs.recipientEmail = "Enter a valid email address.";
    }
    if (form.expiresAt && new Date(form.expiresAt) < new Date().setHours(0, 0, 0, 0)) {
      errs.expiresAt = "Expiration must be in the future.";
    }
    if (form.password && form.password.length < 4) {
      errs.password = "Password must be at least 4 characters.";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    setIsSaving(true);
    try {
      const created = await onSubmit(form);
      setShareUrl(created.share_url);
    } catch (err) {
      setErrors({ recipientEmail: err.message || "Couldn't create the shared link" });
    } finally {
      setIsSaving(false);
    }
  }

  if (shareUrl) {
    return (
      <ModalShell title="Shared link created" onClose={onClose} labelledBy="share-file-title"
        footer={<button type="button" className="btn btn--primary" onClick={onClose}>Done</button>}
      >
        <p className="form-field__hint">"{file.name}" is now shared. Anyone with this link (and the permission you set) can access it:</p>
        <div className="form-field">
          <input className="form-field__input" readOnly value={shareUrl} onFocus={(e) => e.target.select()} />
        </div>
      </ModalShell>
    );
  }

  return (
    <ModalShell title={`Create shared link for "${file.name}"`} onClose={onClose} labelledBy="share-file-title"
      footer={(
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={isSaving}>Cancel</button>
          <button type="submit" form="share-file-form" className="btn btn--primary" disabled={isSaving}>
            {isSaving ? "Generating…" : "Generate Link"}
          </button>
        </>
      )}
    >
      <form id="share-file-form" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label htmlFor="recipientEmail">Recipient email</label>
          <input
            id="recipientEmail"
            type="email"
            placeholder="name@company.com"
            value={form.recipientEmail}
            onChange={(e) => setField("recipientEmail", e.target.value)}
            aria-invalid={!!errors.recipientEmail}
          />
          {errors.recipientEmail && <span className="form-field__error">{errors.recipientEmail}</span>}
        </div>

        <div className="form-row">
          <div className="form-field">
            <label htmlFor="access">Permission</label>
            <select id="access" value={form.access} onChange={(e) => setField("access", e.target.value)}>
              <option value="view">View only</option>
              <option value="download">Download</option>
              <option value="edit">Edit</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="expiresAt">Expiration</label>
            <input
              id="expiresAt"
              type="date"
              value={form.expiresAt}
              onChange={(e) => setField("expiresAt", e.target.value)}
              aria-invalid={!!errors.expiresAt}
            />
            {errors.expiresAt && <span className="form-field__error">{errors.expiresAt}</span>}
          </div>
        </div>

        <div className="form-field">
          <label htmlFor="password">Password protection (optional)</label>
          <input
            id="password"
            type="text"
            placeholder="Leave blank for no password"
            value={form.password}
            onChange={(e) => setField("password", e.target.value)}
            aria-invalid={!!errors.password}
          />
          {errors.password && <span className="form-field__error">{errors.password}</span>}
        </div>

        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={form.allowDownload}
            onChange={(e) => setField("allowDownload", e.target.checked)}
          />
          Allow download
        </label>
      </form>
    </ModalShell>
  );
}
