import React from "react";
import { FileTextIcon, FileZipIcon, FileImageIcon } from "../../../layout/icons";

export default function FileTypeIcon({ category, ...props }) {
  if (category === "Images") return <FileImageIcon {...props} />;
  if (category === "Archives") return <FileZipIcon {...props} />;
  return <FileTextIcon {...props} />;
}
