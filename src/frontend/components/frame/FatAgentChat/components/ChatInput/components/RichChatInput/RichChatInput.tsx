import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  createEditor,
  Descendant,
  Editor,
  Range,
  Transforms,
  BaseEditor,
} from "slate";
import { withHistory, HistoryEditor } from "slate-history";
import {
  Editable,
  ReactEditor,
  RenderElementProps,
  Slate,
  withReact,
} from "slate-react";
import classNames from "classnames";
import {
  FileMarkdownOutlined,
  FileOutlined,
  CodeOutlined,
  AppstoreOutlined,
  BookOutlined,
  ProfileOutlined,
} from "@ant-design/icons";
import styles from "./RichChatInput.less";
import { Icon } from "components";
import { board } from "utils";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { setInputDoc } from "reducers/agent/agentSlice";
import {
  CHAT_INPUT_ADD_REF_EVENT,
  ChatRef,
  ChatRefElement,
  emptyInputDoc,
  isRefElement,
  serializeInputDoc,
} from "../../../../types";

type CustomEditor = BaseEditor & ReactEditor & HistoryEditor;

interface RichChatInputProps {
  disabled?: boolean;
  placeholder?: string;
  onSend: () => void;
}

const getBlockIcon = (blockType?: string): React.ReactNode => {
  if (blockType) {
    const typeItem = board
      .getBlockTypes({ includePlugin: true })
      .find((item) => item.type === blockType);
    if (typeItem?.iconType) {
      return <Icon type={typeItem.iconType} size={14} />;
    }
  }
  return <AppstoreOutlined />;
};

const getRefIcon = (data: ChatRef): React.ReactNode => {
  switch (data.type) {
    case "bookFile":
      return <BookOutlined />;
    case "block":
      return getBlockIcon(data.blockType);
    case "skillFile":
      return <FileMarkdownOutlined />;
    case "mcpToolFile":
      return <CodeOutlined />;
    case "outputLog":
      return <ProfileOutlined />;
    default:
      return <FileOutlined />;
  }
};

const RefChip: React.FC<RenderElementProps> = (props) => {
  const { attributes, children, element } = props;
  const refEl = element as unknown as ChatRefElement;
  const data = refEl.data;
  return (
    <span
      {...attributes}
      contentEditable={false}
      className={classNames(styles.chip, styles[`chip_${data.type}`])}
      title={data.content || data.relPath || data.label}
    >
      <span className={styles.chipIcon}>{getRefIcon(data)}</span>
      <span className={styles.chipLabel}>{data.label}</span>
      {children}
    </span>
  );
};

const RenderElement: React.FC<RenderElementProps> = (props) => {
  const { attributes, children, element } = props;
  if (isRefElement(element)) {
    return <RefChip {...props} />;
  }
  return (
    <div {...attributes} className={styles.paragraph}>
      {children}
    </div>
  );
};

const withRefs = (editor: CustomEditor): CustomEditor => {
  const { isInline, isVoid } = editor;
  editor.isInline = (element) => {
    return isRefElement(element) ? true : isInline(element);
  };
  editor.isVoid = (element) => {
    return isRefElement(element) ? true : isVoid(element);
  };
  return editor;
};

const inputDocKey = (doc: Descendant[] | undefined): string => {
  if (!Array.isArray(doc) || doc.length === 0) return "\u0000";
  const { text, refs } = serializeInputDoc(doc);
  return `${text}\u0000${refs.map((r) => `${r.type}:${r.id}`).join("\u0001")}`;
};

const insertRefChip = (editor: CustomEditor, ref: ChatRef) => {
  const chip: ChatRefElement = {
    type: "ref",
    data: ref,
    children: [{ text: "" }],
  };
  if (!editor.selection) {
    const end = Editor.end(editor, []);
    Transforms.select(editor, end);
  }
  // Insert the chip at the current cursor position.
  // `select: true` moves the selection to the end of the inserted node so
  // that the cursor lands AFTER the chip instead of staying before it.
  Transforms.insertNodes(editor, chip, { select: true });
  // The chip is an inline void; move one offset forward to escape out of it
  // before inserting the trailing space.
  Transforms.move(editor, { unit: "offset" });
  Transforms.insertText(editor, " ");
  try {
    ReactEditor.focus(editor);
  } catch {
    // focus may fail if not yet mounted; ignore
  }
};

const RichChatInput: React.FC<RichChatInputProps> = (props) => {
  const { disabled, placeholder, onSend } = props;
  const dispatch = useAppDispatch();
  const storedDoc = useAppSelector((state) => state.agent.inputDoc);

  const [editor] = useState<CustomEditor>(() =>
    withRefs(withHistory(withReact(createEditor()))),
  );

  // Remember last valid selection so external chip inserts land correctly
  const lastSelectionRef = useRef<Range | null>(null);

  const value = useMemo<Descendant[]>(() => {
    if (Array.isArray(storedDoc) && storedDoc.length > 0) return storedDoc;
    return emptyInputDoc();
  }, [storedDoc]);

  // Slate only reads initialValue on mount. Mirror external store updates
  // (retry fills the doc; send clears it) without fighting keystrokes.
  const prevDocRef = useRef<Descendant[]>(value);
  const applyingExternalRef = useRef(false);
  useEffect(() => {
    if (prevDocRef.current === storedDoc) return;
    prevDocRef.current = storedDoc;
    if (applyingExternalRef.current) {
      applyingExternalRef.current = false;
      return;
    }
    const nextDoc =
      Array.isArray(storedDoc) && storedDoc.length > 0
        ? storedDoc
        : emptyInputDoc();
    if (inputDocKey(editor.children) === inputDocKey(nextDoc)) return;

    applyingExternalRef.current = true;
    const cloned = JSON.parse(JSON.stringify(nextDoc)) as Descendant[];
    try {
      Editor.withoutNormalizing(editor, () => {
        Transforms.deselect(editor);
        for (let i = editor.children.length - 1; i >= 0; i--) {
          Transforms.removeNodes(editor, { at: [i] });
        }
        Transforms.insertNodes(editor, cloned, { at: [0] });
      });
      const isEmpty = inputDocKey(cloned) === "\u0000";
      if (isEmpty) {
        lastSelectionRef.current = null;
        return;
      }
      const end = Editor.end(editor, []);
      Transforms.select(editor, end);
      lastSelectionRef.current = editor.selection;
      ReactEditor.focus(editor);
    } catch (err) {
      applyingExternalRef.current = false;
      console.error("Failed to apply chat input doc:", err);
    }
  }, [editor, storedDoc]);

  const handleChange = useCallback(
    (next: Descendant[]) => {
      dispatch(setInputDoc(next));
      // Remember the latest valid selection. We only update when the
      // selection is non-null so that a transient deselection (e.g. on blur)
      // does not wipe out the previously recorded cursor position.
      if (editor.selection) {
        lastSelectionRef.current = editor.selection;
      }
    },
    [dispatch, editor],
  );

  // Persist the cursor position on blur so that inserting a chip after the
  // input loses focus still lands at the user's last caret location.
  const handleBlur = useCallback(() => {
    if (editor.selection) {
      lastSelectionRef.current = editor.selection;
    }
  }, [editor]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        onSend();
        return;
      }
      if (e.key === "Enter" && e.shiftKey) {
        e.preventDefault();
        editor.insertText("\n");
      }
    },
    [editor, onSend],
  );

  // Listen for external "add ref" events and insert chips
  useEffect(() => {
    const handler = (evt: Event) => {
      const detail = (evt as CustomEvent<ChatRef>).detail;
      if (!detail || !detail.id || !detail.type || !detail.label) return;
      // Restore the remembered cursor position when the editor has no
      // current selection (e.g. after losing focus) so chips insert where
      // the caret last was, not at the end of the document.
      if (lastSelectionRef.current) {
        try {
          Transforms.select(editor, lastSelectionRef.current);
        } catch {
          // selection path may have become invalid; ignore
        }
      }
      insertRefChip(editor, detail);
    };
    window.addEventListener(CHAT_INPUT_ADD_REF_EVENT, handler);
    return () => {
      window.removeEventListener(CHAT_INPUT_ADD_REF_EVENT, handler);
    };
  }, [editor]);

  const renderElement = useCallback((p: RenderElementProps) => {
    return <RenderElement {...p} />;
  }, []);

  return (
    <div
      className={classNames(
        styles.container,
        disabled ? styles.disabled : undefined,
      )}
    >
      <Slate editor={editor} initialValue={value} onChange={handleChange}>
        <Editable
          className={styles.editable}
          placeholder={placeholder}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          renderElement={renderElement}
          readOnly={disabled}
          spellCheck={false}
        />
      </Slate>
    </div>
  );
};

export default RichChatInput;
