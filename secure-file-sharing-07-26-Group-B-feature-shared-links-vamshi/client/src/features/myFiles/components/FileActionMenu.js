import React, { useEffect, useRef, useState } from "react";
import { MoreIcon, EditIcon, TrashIcon, DownloadIcon, ShareIcon } from "../../../layout/icons";
import { MoveIcon, RestoreIcon } from "./icons";

export default function FileActionMenu({ file, trashedOnly, onRename, onMove, onDownload, onShare, onTrash, onRestore, onPermanentlyDelete }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    function handleEscape(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <div className="action-menu" ref={ref}>
      <button
        type="button"
        className="action-menu__trigger"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Actions for ${file.name}`}
      >
        <MoreIcon width={16} height={16} />
      </button>
      {open && (
        <div className="action-menu__dropdown" role="menu">
          {trashedOnly ? (
            <>
              <button type="button" role="menuitem" onClick={() => { onRestore(file); setOpen(false); }}>
                <RestoreIcon width={14} height={14} /> Restore
              </button>
              <button
                type="button" role="menuitem" className="action-menu__danger"
                onClick={() => { onPermanentlyDelete(file); setOpen(false); }}
              >
                <TrashIcon width={14} height={14} /> Delete permanently
              </button>
            </>
          ) : (
            <>
              <button type="button" role="menuitem" onClick={() => { onDownload(file); setOpen(false); }}>
                <DownloadIcon width={14} height={14} /> Download
              </button>
              <button type="button" role="menuitem" onClick={() => { onShare(file); setOpen(false); }}>
                <ShareIcon width={14} height={14} /> Create shared link
              </button>
              <button type="button" role="menuitem" onClick={() => { onRename(file); setOpen(false); }}>
                <EditIcon width={14} height={14} /> Rename
              </button>
              <button type="button" role="menuitem" onClick={() => { onMove(file); setOpen(false); }}>
                <MoveIcon width={14} height={14} /> Move to folder
              </button>
              <button
                type="button" role="menuitem" className="action-menu__danger"
                onClick={() => { onTrash(file); setOpen(false); }}
              >
                <TrashIcon width={14} height={14} /> Move to trash
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
