import React from "react";
import classNames from "classnames";
import styles from "./PptEditor.less";

interface PptEditorProps {
  value: string;
  onChange: (value: string) => void;
  darkMode?: boolean;
}

const PptEditor = (props: PptEditorProps) => {
  const { value, onChange, darkMode } = props;
  return (
    <textarea
      className={classNames(styles.editor, {
        [styles.editorDark]: darkMode,
      })}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      spellCheck={false}
    />
  );
};

export default PptEditor;
