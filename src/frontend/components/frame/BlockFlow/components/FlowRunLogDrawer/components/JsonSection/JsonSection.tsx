import React, { ReactNode } from "react";
import styles from "./JsonSection.less";
import { FatJsonEditor, Icon } from "components";
import { IconType } from "enums";

interface JsonSectionProps {
  title: string;
  content: string;
  onCopy?: () => void;
  children?: ReactNode;
}

const JsonSection = (props: JsonSectionProps) => {
  const { title, content, onCopy, children } = props;
  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <span>{title}</span>
        <Icon type={IconType.COPY} onClick={onCopy} size={16} button />
      </div>
      {children ? (
        <div className={styles.content}>{children}</div>
      ) : (
        <FatJsonEditor
          viewOnly
          rootName=""
          value={
            typeof content === "string"
              ? (() => {
                  try {
                    return JSON.parse(content);
                  } catch (e) {
                    console.warn("Invalid JSON provided to JsonSection:", e);
                    return content;
                  }
                })()
              : content
          }
          onChange={() => {}} // onChange is required but we don't need to handle it for display purposes
        />
      )}
    </div>
  );
};

export default JsonSection;
