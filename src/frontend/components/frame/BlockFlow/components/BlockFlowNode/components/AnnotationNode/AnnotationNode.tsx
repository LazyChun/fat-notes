import React, { useEffect, useRef, useState } from "react";
import classNames from "classnames";
import { color as colorUtils } from "utils";
import styles from "./AnnotationNode.less";

interface AnnotationNodeProps {
  node: LogicFlow.AnnotationNode;
  i18n: I18nFn;
  onUpdateNode?: (node: LogicFlow.Node) => void;
}

const AnnotationNode: React.FC<AnnotationNodeProps> = (props) => {
  const { node, i18n, onUpdateNode } = props;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string>(node.text || "");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!editing) setDraft(node.text || "");
  }, [node.text, editing]);

  useEffect(() => {
    if (editing && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  }, [editing]);

  const handleSave = () => {
    const trimmed = draft;
    if (trimmed !== (node.text || "") && onUpdateNode) {
      onUpdateNode({ ...node, text: trimmed } as LogicFlow.AnnotationNode);
    }
    setEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setDraft(node.text || "");
      setEditing(false);
    }
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSave();
    }
  };

  const fontSize = node.fontSize || 14;
  const fontColor = node.fontColor || "#6b6b6b";
  const hAlign = node.hAlign || "left";
  const vAlign = node.vAlign || "top";
  const italic = node.italic;
  const bold = node.bold;

  const justifyContent =
    hAlign === "center"
      ? "center"
      : hAlign === "right"
        ? "flex-end"
        : "flex-start";
  const alignItems =
    vAlign === "middle"
      ? "center"
      : vAlign === "bottom"
        ? "flex-end"
        : "flex-start";

  return (
    <div
      className={classNames(styles.container, { [styles.editing]: editing })}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
      style={{
        justifyContent,
        alignItems,
        fontSize,
        color: fontColor,
        fontStyle: italic ? "italic" : "normal",
        fontWeight: bold ? "bold" : "normal",
        textAlign: hAlign as "left" | "center" | "right",
        background: colorUtils.withAlpha(node.bgColor, node.bgOpacity ?? 100),
      }}
    >
      {editing ? (
        <textarea
          ref={textareaRef}
          className={styles.editor}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          onMouseDown={(e) => e.stopPropagation()}
          placeholder={i18n.text(
            "block.flow.node.annotation.content.placeholder",
          )}
          style={{ fontSize, color: fontColor }}
        />
      ) : (
        <div className={styles.text}>
          {node.text || (
            <span className={styles.placeholder}>
              {i18n.text("block.flow.node.annotation.placeholder")}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default AnnotationNode;
