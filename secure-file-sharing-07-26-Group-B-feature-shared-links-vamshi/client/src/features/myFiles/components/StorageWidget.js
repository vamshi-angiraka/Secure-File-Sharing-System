import React from "react";
import { formatBytes } from "../utils/format";

export default function StorageWidget({ stats }) {
  const percent = Math.min(stats.usedPercent ?? 0, 100);

  return (
    <div className="storage-widget">
      <div className="storage-widget__row">
        <span className="storage-widget__label">Storage</span>
        <span className="storage-widget__percent">{percent}%</span>
      </div>
      <div className="storage-widget__bar">
        <div className="storage-widget__bar-fill" style={{ width: `${percent}%` }} />
      </div>
      <p className="storage-widget__caption">
        {formatBytes(stats.usedBytes)} / {formatBytes(stats.totalBytes)} used
      </p>
    </div>
  );
}
