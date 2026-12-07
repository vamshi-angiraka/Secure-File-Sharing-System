import React, { useEffect, useState } from 'react';
import { Clock3, File, RotateCcw, Trash2 } from 'lucide-react';
import { filesAPI } from '../utils/api';
import ConfirmModal from '../features/myFiles/components/ConfirmModal';

const fileName = (file) => file.name || file.original_name || 'Untitled file';

const expiryLabel = (purgeAt) => {
  if (!purgeAt) return 'Expires in 30 days';
  const days = Math.max(0, Math.ceil((new Date(purgeAt).getTime() - Date.now()) / 86400000));
  return days === 1 ? 'Expires in 1 day' : `Expires in ${days} days`;
};

export default function Trash() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [filePendingDelete, setFilePendingDelete] = useState(null);

  const loadTrash = async () => {
    setLoading(true);
    try {
      const { data } = await filesAPI.trash();
      setFiles(data.files || []);
    } catch (error) {
      setMessage(error?.response?.data?.detail || 'Unable to load trash.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadTrash(); }, []);

  const restore = async (file) => {
    try {
      await filesAPI.restore(file.id);
      setFiles((current) => current.filter((item) => item.id !== file.id));
      setMessage(`"${fileName(file)}" restored.`);
    } catch (error) {
      setMessage(error?.response?.data?.detail || 'Unable to restore file.');
      loadTrash();
    }
  };

  const permanentlyDelete = async () => {
    const file = filePendingDelete;
    if (!file) return;
    try {
      await filesAPI.permanentlyDelete(file.id);
      setFiles((current) => current.filter((item) => item.id !== file.id));
      setMessage(`"${fileName(file)}" permanently deleted.`);
    } catch (error) {
      setMessage(error?.response?.data?.detail || 'Unable to permanently delete file.');
    }
    setFilePendingDelete(null);
  };

  return (
    <main className="my-files-page">
      <div className="flat-page-header">
        <div className="flat-header-left">
          <h1 className="flat-page-title">Trash</h1>
          <p className="flat-page-subtitle">Deleted files stay here for 30 days before automatic removal.</p>
        </div>
      </div>

      {message && <p className="my-files-toast is-success">{message}</p>}
      {loading ? <div className="my-files-loading"><p>Loading trash...</p></div> : files.length === 0 ? (
        <div className="my-files-empty">
          <div className="my-files-empty-icon"><Trash2 size={40} strokeWidth={1.5} /></div>
          <h3 className="my-files-empty-title">Trash is empty</h3>
          <p className="my-files-empty-subtitle">Deleted files will appear here until they expire.</p>
        </div>
      ) : (
        <section className="my-files-grid">
          {files.map((file) => (
            <article className="my-files-card my-files-file-card" key={file.id}>
              <div className="my-files-card-top">
                <div className="my-files-icon-box"><File size={18} /></div>
                <span className="my-files-type-chip">Deleted</span>
              </div>
              <h3 className="my-files-card-title" title={fileName(file)}>{fileName(file)}</h3>
              <div className="my-files-card-meta">
                <span>{file.size || 0} bytes</span>
                <span className="my-files-meta-sep">·</span>
                <span>{file.deleted_at ? new Date(file.deleted_at).toLocaleDateString() : 'Recently'}</span>
              </div>
              <div className="my-files-card-footer">
                <span className="my-files-encrypted-badge"><Clock3 size={11} /> {expiryLabel(file.purge_at)}</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="my-files-download-btn" onClick={() => restore(file)} title="Restore">
                    <RotateCcw size={12} /> Restore
                  </button>
                  <button type="button" className="my-files-quick-btn my-files-quick-btn--danger" onClick={() => setFilePendingDelete(file)} title="Delete permanently">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      <ConfirmModal
        isOpen={Boolean(filePendingDelete)}
        onClose={() => setFilePendingDelete(null)}
        onConfirm={permanentlyDelete}
        icon={Trash2}
        title={`Permanently delete "${filePendingDelete ? fileName(filePendingDelete) : ''}"?`}
        message="This file and its encrypted content will be permanently removed. This action cannot be undone."
        confirmText="Delete permanently"
        variant="danger"
      />
    </main>
  );
}
