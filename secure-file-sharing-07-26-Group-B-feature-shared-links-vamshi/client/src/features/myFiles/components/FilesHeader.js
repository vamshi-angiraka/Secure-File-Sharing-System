import React, { useRef } from "react";
import { SearchIcon } from "../../../layout/icons";
import { UploadCloudIcon } from "./icons";

export default function FilesHeader({ searchQuery, onSearchChange, onUpload, isUploading }) {
  const inputRef = useRef(null);

  return (
    <div className="page-header">
      <div>
        <h1 className="page-header__title">My Files</h1>
      </div>
      <div className="page-header__actions">
        <div className="search-bar">
          <span className="search-bar__icon"><SearchIcon width={16} height={16} /></span>
          <input
            type="text"
            className="search-bar__input"
            placeholder="Search files..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) onUpload(e.target.files);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => inputRef.current?.click()}
          disabled={isUploading}
        >
          <UploadCloudIcon width={16} height={16} />
          {isUploading ? "Uploading…" : "Upload"}
        </button>
      </div>
    </div>
  );
}
