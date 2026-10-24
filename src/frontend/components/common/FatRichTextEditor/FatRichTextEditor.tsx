import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import classNames from "classnames";
import {
  createEditor,
  Descendant,
  Editor,
  Element,
  Range,
  Text,
  Transforms,
} from "slate";
import { withHistory } from "slate-history";
import {} from "@ant-design/icons";
import {
  Editable,
  RenderElementProps,
  RenderLeafProps,
  ReactEditor,
  Slate,
  withReact,
} from "slate-react";
import styles from "./FatRichTextEditor.less";
import { RichTextToolbar } from "./components";
import { VARIABLE_QUERY_RE } from "@/utils/boardVariable";
import SystemVarMark from "../SystemVarMark/SystemVarMark";

type RichTextMark = "bold" | "italic" | "underline" | "code";
type RichTextBlock =
  | "paragraph"
  | "heading-one"
  | "heading-two"
  | "block-quote"
  | "numbered-list"
  | "bulleted-list"
  | "list-item";

const LIST_TYPES: RichTextBlock[] = ["numbered-list", "bulleted-list"];

interface VariableOption {
  id: string;
  name: string;
  system?: boolean;
}

export interface FatRichTextEditorProps {
  value: Descendant[];
  onChange?: (value: Descendant[]) => void;
  readOnly?: boolean;
  placeholder?: string;
  className?: string;
  editorClassName?: string;
  slateKey?: React.Key;
  autoFocus?: boolean;
  showToolbar?: boolean;
  floatingToolbar?: boolean;
  stopMouseDownPropagation?: boolean;
  enableVariableInput?: boolean;
  variableOptions?: VariableOption[];
  // 失焦回调，用于节点内联编辑结束 - AgentCode
  onBlur?: () => void;
}

const isMarkActive = (editor: Editor, format: RichTextMark) => {
  const marks = Editor.marks(editor) as Record<string, unknown> | null;
  return marks ? marks[format] === true : false;
};

const toggleMark = (editor: Editor, format: RichTextMark) => {
  const active = isMarkActive(editor, format);
  if (active) {
    Editor.removeMark(editor, format);
  } else {
    Editor.addMark(editor, format, true);
  }
};

const getMarkColor = (editor: Editor) => {
  const marks = Editor.marks(editor) as Record<string, unknown> | null;
  const c = marks?.color;
  return typeof c === "string" && c ? c : undefined;
};

const setMarkColor = (editor: Editor, color?: string) => {
  if (!color) {
    Editor.removeMark(editor, "color");
    return;
  }
  Editor.addMark(editor, "color", color);
};

const isBlockActive = (editor: Editor, format: RichTextBlock) => {
  const [match] = Editor.nodes(editor, {
    match: (n) => {
      if (!Element.isElement(n)) return false;
      const t = (n as unknown as { type?: string }).type;
      return t === format;
    },
  });
  return !!match;
};

const toggleBlock = (editor: Editor, format: RichTextBlock) => {
  const isActive = isBlockActive(editor, format);
  const isList = LIST_TYPES.includes(format);

  Transforms.unwrapNodes(editor, {
    match: (n) => {
      if (!Element.isElement(n)) return false;
      const t = (n as unknown as { type?: string }).type;
      return t ? LIST_TYPES.includes(t as RichTextBlock) : false;
    },
    split: true,
  });

  const newType: RichTextBlock = isActive
    ? "paragraph"
    : isList
      ? "list-item"
      : format;

  Transforms.setNodes(
    editor,
    { type: newType } as unknown as Partial<Element>,
    {
      match: (n) => Element.isElement(n),
    },
  );

  if (!isActive && isList) {
    const block: { type: RichTextBlock; children: Descendant[] } = {
      type: format,
      children: [],
    };
    Transforms.wrapNodes(editor, block as unknown as Element);
  }
};

const RenderElement = (props: RenderElementProps) => {
  const { attributes, children, element } = props;
  const type = (element as unknown as { type?: string }).type;

  if (type === "heading-one") return <h1 {...attributes}>{children}</h1>;
  if (type === "heading-two") return <h2 {...attributes}>{children}</h2>;
  if (type === "block-quote")
    return <blockquote {...attributes}>{children}</blockquote>;
  if (type === "bulleted-list") return <ul {...attributes}>{children}</ul>;
  if (type === "numbered-list") return <ol {...attributes}>{children}</ol>;
  if (type === "list-item") return <li {...attributes}>{children}</li>;
  return <p {...attributes}>{children}</p>;
};

const RenderLeaf = (props: RenderLeafProps) => {
  const { attributes, children, leaf } = props;
  const marks = leaf as unknown as Record<string, unknown>;

  let next = children;
  if (marks.bold === true) next = <strong>{next}</strong>;
  if (marks.italic === true) next = <em>{next}</em>;
  if (marks.underline === true) next = <u>{next}</u>;
  if (marks.code === true) next = <code>{next}</code>;

  const color = typeof marks.color === "string" ? marks.color : undefined;
  return (
    <span
      {...attributes}
      style={{
        ...(attributes as unknown as { style?: React.CSSProperties }).style,
        color: color || undefined,
      }}
    >
      {next}
    </span>
  );
};

const FatRichTextEditor: React.FC<FatRichTextEditorProps> = (props) => {
  const {
    value,
    onChange,
    readOnly = false,
    placeholder,
    className,
    editorClassName,
    slateKey,
    autoFocus = false,
    showToolbar = true,
    floatingToolbar = false,
    stopMouseDownPropagation = true,
    enableVariableInput = false,
    variableOptions,
    onBlur,
  } = props;

  const [editor] = useState(() => withHistory(withReact(createEditor())));
  const containerRef = useRef<HTMLDivElement>(null);

  const renderElement = useCallback((p: RenderElementProps) => {
    return <RenderElement {...p} />;
  }, []);

  const renderLeaf = useCallback((p: RenderLeafProps) => {
    return <RenderLeaf {...p} />;
  }, []);

  const showToolbarFinal = useMemo(() => {
    return showToolbar && !readOnly;
  }, [readOnly, showToolbar]);

  const [showPopup, setShowPopup] = useState(false);
  const [popupPos, setPopupPos] = useState({ top: 0, left: 0 });
  const [filterText, setFilterText] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [targetRange, setTargetRange] = useState<Range | null>(null);

  const variableOptionsFinal = useMemo(() => {
    if (!enableVariableInput || readOnly) return [];
    return Array.isArray(variableOptions) ? variableOptions : [];
  }, [enableVariableInput, readOnly, variableOptions]);

  const filteredVars = useMemo(() => {
    const ft = filterText.toLowerCase();
    const matched = !ft
      ? variableOptionsFinal
      : variableOptionsFinal.filter((v) =>
          v.name.toLowerCase().startsWith(ft),
        );
    const normal: VariableOption[] = [];
    const system: VariableOption[] = [];
    matched.forEach((item) => {
      if (item.system) {
        system.push(item);
      } else {
        normal.push(item);
      }
    });
    return normal.concat(system);
  }, [filterText, variableOptionsFinal]);

  const getVariableMatch = useCallback(() => {
    if (!enableVariableInput || readOnly) return null;

    const { selection } = editor;
    if (!selection || !Range.isCollapsed(selection)) return null;

    const point = selection.focus;
    const [node, path] = Editor.node(editor, point);
    if (!Text.isText(node)) return null;

    const textBefore = node.text.slice(0, point.offset);
    const match = textBefore.match(VARIABLE_QUERY_RE);
    if (!match) return null;

    const startOffset = point.offset - match[0].length;
    const range: Range = {
      anchor: { path, offset: startOffset },
      focus: { path, offset: point.offset },
    };
    return { range, query: match[1] };
  }, [editor, enableVariableInput, readOnly, variableOptionsFinal.length]);

  const updatePopup = useCallback(() => {
    if (!enableVariableInput || readOnly) {
      setShowPopup(false);
      return;
    }
    const match = getVariableMatch();
    if (!match) {
      setShowPopup(false);
      return;
    }

    setTargetRange(match.range);
    setFilterText(match.query);
    setShowPopup(true);
    setActiveIndex(0);
  }, [editor, enableVariableInput, getVariableMatch, readOnly]);

  const insertVariable = useCallback(
    (varName: string) => {
      if (!enableVariableInput || readOnly) return;
      if (!targetRange) return;

      Transforms.select(editor, targetRange);
      Transforms.insertText(editor, "$" + varName);
      setShowPopup(false);
      ReactEditor.focus(editor);
    },
    [editor, enableVariableInput, readOnly, targetRange],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!readOnly && enableVariableInput && e.key === "$") {
        e.preventDefault();
        Transforms.insertText(editor, "$");
        updatePopup();
        return;
      }

      if (showPopup) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          if (filteredVars.length) {
            setActiveIndex((prev) => (prev + 1) % filteredVars.length);
          }
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          if (filteredVars.length) {
            setActiveIndex(
              (prev) => (prev - 1 + filteredVars.length) % filteredVars.length,
            );
          }
          return;
        }
        if (e.key === "Enter" || e.key === "Tab") {
          if (filteredVars.length) {
            e.preventDefault();
            insertVariable(filteredVars[activeIndex].name);
          }
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          setShowPopup(false);
          return;
        }
      }

      if (readOnly) return;
      if (!(e.ctrlKey || e.metaKey)) return;

      const key = e.key.toLowerCase();
      if (key === "b") {
        e.preventDefault();
        toggleMark(editor, "bold");
      } else if (key === "i") {
        e.preventDefault();
        toggleMark(editor, "italic");
      } else if (key === "u") {
        e.preventDefault();
        toggleMark(editor, "underline");
      } else if (key === "`") {
        e.preventDefault();
        toggleMark(editor, "code");
      }
    },
    [
      activeIndex,
      editor,
      enableVariableInput,
      filteredVars,
      insertVariable,
      readOnly,
      showPopup,
      updatePopup,
    ],
  );

  useEffect(() => {
    if (!showPopup) return;
    const raf = requestAnimationFrame(() => {
      try {
        if (!editor.selection) return;
        const domRange = ReactEditor.toDOMRange(editor, editor.selection);
        const rect = domRange.getBoundingClientRect();
        const containerRect = containerRef.current?.getBoundingClientRect();
        if (!containerRect) return;

        setPopupPos({
          top: rect.bottom - containerRect.top + 6,
          left: rect.left - containerRect.left,
        });
      } catch {
        setShowPopup(false);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [editor, showPopup]);

  useEffect(() => {
    const onClick = () => setShowPopup(false);
    if (showPopup) {
      document.addEventListener("click", onClick);
    }
    return () => document.removeEventListener("click", onClick);
  }, [showPopup]);

  useEffect(() => {
    if (readOnly || !autoFocus) {
      return;
    }
    const raf = requestAnimationFrame(() => {
      ReactEditor.focus(editor);
      try {
        const end = Editor.end(editor, []);
        Transforms.select(editor, end);
      } catch {
        return;
      }
    });
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [autoFocus, editor, readOnly, slateKey]);

  return (
    <div
      className={classNames(styles.container, className, {
        [styles.hasFloatingToolbar]: floatingToolbar,
      })}
      ref={containerRef}
    >
      <Slate
        key={slateKey}
        editor={editor}
        initialValue={value}
        onChange={(v) => {
          onChange?.(v);
          updatePopup();
        }}
      >
        {showToolbarFinal ? (
          <div
            className={classNames({
              [styles.floatingToolbarWrap]: floatingToolbar,
            })}
          >
            <RichTextToolbar
              onMouseDownCapture={(e) => {
                if (!stopMouseDownPropagation) return;
                e.stopPropagation();
              }}
              isMarkActive={(f) => isMarkActive(editor, f)}
              toggleMark={(f) => toggleMark(editor, f)}
              markColor={() => getMarkColor(editor)}
              setMarkColor={(c) => setMarkColor(editor, c)}
              isBlockActive={(f) => isBlockActive(editor, f)}
              toggleBlock={(f) => toggleBlock(editor, f)}
            />
          </div>
        ) : null}
        <Editable
          className={classNames(styles.editor, editorClassName)}
          readOnly={readOnly}
          placeholder={placeholder}
          renderElement={renderElement}
          renderLeaf={renderLeaf}
          onKeyDown={handleKeyDown}
          onBlur={(e) => {
            // 焦点仍在编辑器容器内（如工具栏）时不触发外部 onBlur - AgentCode
            const next = e.relatedTarget as Node | null;
            if (next && containerRef.current?.contains(next)) {
              return;
            }
            onBlur?.();
          }}
          onMouseDown={(e) => {
            if (!stopMouseDownPropagation) return;
            e.stopPropagation();
          }}
        />
        {showPopup ? (
          <div
            className={styles.variablePopup}
            style={{ top: popupPos.top, left: popupPos.left }}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            {filteredVars.map((v, i) => (
              <div
                key={v.id}
                className={classNames(styles.variableItem, {
                  [styles.active]: i === activeIndex,
                })}
                onMouseDown={(e) => {
                  e.preventDefault();
                  insertVariable(v.name);
                }}
              >
                <span className={styles.variableName}>{v.name}</span>
                {v.system ? <SystemVarMark /> : null}
              </div>
            ))}
            {filteredVars.length === 0 ? (
              <div
                className={styles.variableItem}
                style={{ color: "#999", cursor: "default" }}
              >
                No variables
              </div>
            ) : null}
          </div>
        ) : null}
      </Slate>
    </div>
  );
};

export default FatRichTextEditor;
