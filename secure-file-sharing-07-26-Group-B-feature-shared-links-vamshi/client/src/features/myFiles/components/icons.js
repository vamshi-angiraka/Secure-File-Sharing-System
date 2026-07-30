import React from "react";

const base = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

export const UploadCloudIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M7 18a4.5 4.5 0 0 1-1-8.9A5 5 0 0 1 15.5 7a4 4 0 0 1 1 7.9" />
    <path d="M12 12v8m0-8 3 3m-3-3-3 3" />
  </svg>
);

export const FolderPlusIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
    <path d="M12 11v4m-2-2h4" />
  </svg>
);

export const MoveIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M5 9V5a2 2 0 0 1 2-2h4l2 2h4a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-3" />
    <path d="M3 12l4-4v3h5v2H7v3l-4-4Z" />
  </svg>
);

export const StarFilledIcon = (p) => (
  <svg {...base} fill="currentColor" stroke="none" {...p}>
    <path d="M12 3l2.6 5.6 6.1.6-4.6 4.1 1.3 6-5.4-3.1L6.6 19.3l1.3-6-4.6-4.1 6.1-.6L12 3Z" />
  </svg>
);

export const RestoreIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M3 12a9 9 0 1 0 3-6.7" />
    <path d="M3 4v5h5" />
  </svg>
);
