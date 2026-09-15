import React from "react";
import { FileText } from "lucide-react";
import styles from "./FileItem.less";

interface FileItemProps {
  type: "board" | "block";
  name: string;
  subName?: string;
}

const FileItem: React.FC<FileItemProps> = ({ type, name, subName }) => {
  const displayName = name || "Unnamed Board";
  const displayPath = subName?.trim();
  const title = displayPath ? `${displayName} ${displayPath}` : displayName;

  return (
    <div className={styles.container}>
      <FileText className={styles.icon} />
      <span className={styles.text} title={title}>
        {displayName}
        {displayPath ? (
          <span className={styles.path}> {displayPath}</span>
        ) : null}
      </span>
    </div>
  );
};

export default FileItem;
