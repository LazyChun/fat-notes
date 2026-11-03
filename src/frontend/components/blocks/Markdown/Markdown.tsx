import React, {
  Fragment,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
  useRef,
  useEffect,
} from "react";
import styles from "./Markdown.less";
import classNames from "classnames";
import { BlockFrame } from "../";
import MDEditor from "@uiw/react-md-editor";
import "@uiw/react-md-editor/markdown-editor.css";
import "@uiw/react-markdown-preview/markdown.css";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { onUpdateBlock, onSaveBoard } from "reducers/board/boardSlice";
import { BlockContext } from "contexts";
import { useBlockInputBindings, useI18n } from "hooks";
import {
  replaceDollarTokens,
  VARIABLE_QUERY_RE,
} from "@/utils/boardVariable";
import SystemVarMark from "../../common/SystemVarMark/SystemVarMark";
import * as AntIcons from "@ant-design/icons";

interface MarkdownProps {
  item: Block.Item;
  inConfig?: boolean;
}

type Block =
  | { type: "heading"; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { type: "paragraph"; lines: string[] }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "code"; code: string; lang?: string };

const tokenizeInline = (
  input: string,
  opts: { openLinksInNewTab?: boolean },
): ReactNode[] => {
  if (!input) {
    return [""];
  }
  const out: ReactNode[] = [];
  let rest = input;
  const pushText = (text: string) => {
    if (!text) {
      return;
    }
    out.push(text);
  };

  while (rest) {
    const match = rest.match(
      /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[[^\]\n]+\]\([^) \n]+\))/,
    );
    if (!match || match.index === undefined) {
      pushText(rest);
      break;
    }
    const idx = match.index;
    pushText(rest.slice(0, idx));
    const token = match[0];
    rest = rest.slice(idx + token.length);

    if (token.startsWith("**") && token.endsWith("**")) {
      const text = token.slice(2, -2);
      out.push(<strong key={out.length}>{text}</strong>);
      continue;
    }
    if (token.startsWith("*") && token.endsWith("*")) {
      const text = token.slice(1, -1);
      out.push(<em key={out.length}>{text}</em>);
      continue;
    }
    if (token.startsWith("`") && token.endsWith("`")) {
      const text = token.slice(1, -1);
      out.push(
        <code key={out.length} className={styles.inlineCode}>
          {text}
        </code>,
      );
      continue;
    }
    if (token.startsWith("[") && token.includes("](") && token.endsWith(")")) {
      const closeIdx = token.indexOf("](");
      const text = token.slice(1, closeIdx);
      const href = token.slice(closeIdx + 2, -1);
      out.push(
        <a
          key={out.length}
          href={href}
          target={opts.openLinksInNewTab ? "_blank" : undefined}
          rel={opts.openLinksInNewTab ? "noreferrer" : undefined}
        >
          {text}
        </a>,
      );
      continue;
    }
    pushText(token);
  }

  return out.length ? out : [input];
};

const parseBlocks = (markdown: string): Block[] => {
  const lines = markdown.split(/\r?\n/);
  const blocks: Block[] = [];
  let i = 0;

  const isUl = (line: string) => /^(\s*[-*])\s+/.test(line);
  const isOl = (line: string) => /^\s*\d+\.\s+/.test(line);
  const isHeading = (line: string) => /^\s*#{1,6}\s+/.test(line);

  while (i < lines.length) {
    const line = lines[i];

    const fenceMatch = line.match(/^\s*```(\S+)?\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1];
      i += 1;
      const codeLines: string[] = [];
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) {
        i += 1;
      }
      blocks.push({ type: "code", code: codeLines.join("\n"), lang });
      continue;
    }

    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (isHeading(line)) {
      const m = line.match(/^\s*(#{1,6})\s+(.*)$/);
      if (m) {
        const level = m[1].length as 1 | 2 | 3 | 4 | 5 | 6;
        blocks.push({ type: "heading", level, text: m[2] });
        i += 1;
        continue;
      }
    }

    if (isUl(line)) {
      const items: string[] = [];
      while (i < lines.length && isUl(lines[i]) && lines[i].trim()) {
        items.push(lines[i].replace(/^(\s*[-*])\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    if (isOl(line)) {
      const items: string[] = [];
      while (i < lines.length && isOl(lines[i]) && lines[i].trim()) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*```/.test(lines[i]) &&
      !isHeading(lines[i]) &&
      !isUl(lines[i]) &&
      !isOl(lines[i])
    ) {
      para.push(lines[i]);
      i += 1;
    }
    blocks.push({ type: "paragraph", lines: para });
  }

  return blocks;
};

const renderBlock = (
  block: Block,
  idx: number,
  opts: { openLinksInNewTab?: boolean },
): ReactNode => {
  if (block.type === "heading") {
    const children = tokenizeInline(block.text, opts);
    const props = { key: idx };
    if (block.level === 1) return <h1 {...props}>{children}</h1>;
    if (block.level === 2) return <h2 {...props}>{children}</h2>;
    if (block.level === 3) return <h3 {...props}>{children}</h3>;
    if (block.level === 4) return <h4 {...props}>{children}</h4>;
    if (block.level === 5) return <h5 {...props}>{children}</h5>;
    return <h6 {...props}>{children}</h6>;
  }
  if (block.type === "code") {
    return (
      <pre key={idx} className={styles.codeBlock}>
        <code>{block.code}</code>
      </pre>
    );
  }
  if (block.type === "ul") {
    return (
      <ul key={idx}>
        {block.items.map((it, i) => (
          <li key={i}>{tokenizeInline(it, opts)}</li>
        ))}
      </ul>
    );
  }
  if (block.type === "ol") {
    return (
      <ol key={idx}>
        {block.items.map((it, i) => (
          <li key={i}>{tokenizeInline(it, opts)}</li>
        ))}
      </ol>
    );
  }
  return (
    <p key={idx}>
      {block.lines.map((line, i) => (
        <Fragment key={i}>
          {tokenizeInline(line, opts)}
          {i === block.lines.length - 1 ? null : <br />}
        </Fragment>
      ))}
    </p>
  );
};

// Helper to get caret coordinates
const getCaretCoordinates = (
  element: HTMLTextAreaElement,
  position: number,
) => {
  const div = document.createElement("div");
  document.body.appendChild(div);

  const style = window.getComputedStyle(element);

  div.style.whiteSpace = "pre-wrap";
  div.style.wordWrap = "break-word";
  div.style.position = "absolute";
  div.style.visibility = "hidden";

  const properties = [
    "direction",
    "boxSizing",
    "width",
    "height",
    "overflowX",
    "overflowY",
    "borderTopWidth",
    "borderRightWidth",
    "borderBottomWidth",
    "borderLeftWidth",
    "borderStyle",
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",
    "fontStyle",
    "fontVariant",
    "fontWeight",
    "fontStretch",
    "fontSize",
    "fontSizeAdjust",
    "lineHeight",
    "fontFamily",
    "textAlign",
    "textTransform",
    "textIndent",
    "textDecoration",
    "letterSpacing",
    "wordSpacing",
    "tabSize",
    "MozTabSize",
  ];

  properties.forEach((prop) => {
    // @ts-ignore
    div.style[prop] = style[prop];
  });

  div.textContent = element.value.substring(0, position);

  const span = document.createElement("span");
  span.textContent = element.value.substring(position) || ".";
  div.appendChild(span);

  const coordinates = {
    top: span.offsetTop + parseInt(style.borderTopWidth),
    left: span.offsetLeft + parseInt(style.borderLeftWidth),
    height: parseInt(style.lineHeight),
  };

  document.body.removeChild(div);
  return coordinates;
};

// Markdown组件
const Markdown = (props: MarkdownProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const { readonly } = useContext(BlockContext);
  const markdownProperty = item.options?.markdown;
  const savedContent = markdownProperty?.content || "";
  // 配置页预览卡片被防抖过，受控 value 若仍读 item，输入会立刻被旧内容盖掉
  const liveEditContent = useAppSelector((state) => {
    if (!inConfig) {
      return undefined;
    }
    const current = state.blockEdit.currentBlock;
    if (!current || current.id !== item.id) {
      return undefined;
    }
    return current.options?.markdown?.content ?? "";
  });
  const content =
    liveEditContent !== undefined ? liveEditContent : savedContent;
  const { inputVars, inputValues } = useBlockInputBindings({ bConfig: item });

  // 仪表盘直接编辑模式（非 inConfig、非 readonly）
  const canInlineEdit = !inConfig && !readonly;
  const [isEditing, setIsEditing] = useState(false);
  const [draftContent, setDraftContent] = useState(content);
  const draftRef = useRef(content);
  const editingRef = useRef(false);
  const blurTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (inConfig) {
      return;
    }
    if (!isEditing && content !== draftContent) {
      draftRef.current = content;
      setDraftContent(content);
    }
  }, [content, inConfig]); // eslint-disable-line react-hooks/exhaustive-deps

  // Popup logic
  const [showPopup, setShowPopup] = useState(false);
  const [popupPos, setPopupPos] = useState({ top: 0, left: 0 });
  const [filterText, setFilterText] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [textareaEl, setTextareaEl] = useState<HTMLTextAreaElement | null>(
    null,
  );
  const editorRef = useRef<HTMLDivElement>(null);

  const substitutedContent = useMemo(() => {
    return replaceDollarTokens(content, inputValues);
  }, [content, inputValues]);

  const blocks = useMemo(() => {
    return parseBlocks(substitutedContent);
  }, [substitutedContent]);

  const fontStyle = useMemo(() => {
    return {
      fontSize: markdownProperty?.fontSize,
      color: markdownProperty?.fontColor,
      fontWeight: markdownProperty?.bold ? "bold" : undefined,
      fontStyle: markdownProperty?.italic ? "italic" : undefined,
      lineHeight: markdownProperty?.lineHeight || undefined,
    } as React.CSSProperties;
  }, [
    markdownProperty?.bold,
    markdownProperty?.fontColor,
    markdownProperty?.fontSize,
    markdownProperty?.italic,
    markdownProperty?.lineHeight,
  ]);

  const handleEditorChange = useCallback(
    (value: string | undefined) => {
      if (inConfig) {
        dispatch(
          onUpdateEditBlock({
            path: "options.markdown.content",
            value: value || "",
          }),
        );
        return;
      }
      if (isEditing) {
        const next = value || "";
        draftRef.current = next;
        setDraftContent(next);
      }
    },
    [dispatch, inConfig, isEditing],
  );

  // 进入仪表盘直接编辑
  const handleEnterEdit = useCallback(() => {
    if (blurTimerRef.current != null) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    draftRef.current = content;
    setDraftContent(content);
    setShowPopup(false);
    editingRef.current = true;
    setIsEditing(true);
  }, [content]);

  // 退出仪表盘直接编辑并保存
  const handleExitEdit = useCallback(() => {
    if (!editingRef.current) {
      return;
    }
    editingRef.current = false;
    setIsEditing(false);
    setShowPopup(false);
    const nextContent = draftRef.current;
    if (nextContent !== content) {
      const updatedItem: Block.Item = {
        ...item,
        options: {
          ...item.options,
          markdown: {
            ...markdownProperty,
            content: nextContent,
          },
        },
      };
      dispatch(onUpdateBlock(updatedItem));
      dispatch(onSaveBoard({ id: item.boardId }));
    }
  }, [content, item, markdownProperty, dispatch]);

  // 焦点离开编辑区后回到预览（已完成）
  const handleEditorBlur = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      const next = e.relatedTarget as Node | null;
      if (next && e.currentTarget.contains(next)) {
        return;
      }
      if (blurTimerRef.current != null) {
        window.clearTimeout(blurTimerRef.current);
      }
      blurTimerRef.current = window.setTimeout(() => {
        blurTimerRef.current = null;
        const root = editorRef.current;
        const active = document.activeElement;
        if (root && active && root.contains(active)) {
          return;
        }
        handleExitEdit();
      }, 120);
    },
    [handleExitEdit],
  );

  const handlePreviewDoubleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!canInlineEdit) {
        return;
      }
      const target = e.target as HTMLElement;
      if (target.closest("a, button")) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      handleEnterEdit();
    },
    [canInlineEdit, handleEnterEdit],
  );

  const filteredVars = useMemo(() => {
    const matched = !filterText
      ? inputVars
      : inputVars.filter((v) =>
          v.name.toLowerCase().startsWith(filterText.toLowerCase()),
        );
    const normal: typeof inputVars = [];
    const system: typeof inputVars = [];
    matched.forEach((item) => {
      if (item.system) {
        system.push(item);
      } else {
        normal.push(item);
      }
    });
    return normal.concat(system);
  }, [inputVars, filterText]);

  const handleSelect = useCallback(
    (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
      const target = e.target as HTMLTextAreaElement;
      setTextareaEl(target);

      // Check trigger
      const value = target.value;
      const pos = target.selectionStart;
      const textBefore = value.slice(0, pos);
      // Match $ followed by optional alphanumerics at the end
      const match = textBefore.match(VARIABLE_QUERY_RE);

      if (match) {
        const coords = getCaretCoordinates(target, pos);
        // Position relative to the editor container
        // We need to account for scroll if the textarea is scrolled
        // But getCaretCoordinates returns pos relative to textarea content box usually?
        // Actually, let's adjust for scrollTop of the textarea
        const scrollTop = target.scrollTop;
        const scrollLeft = target.scrollLeft;

        // Also need the textarea's position relative to our container
        const textareaRect = target.getBoundingClientRect();
        const containerRect = editorRef.current?.getBoundingClientRect() || {
          top: 0,
          left: 0,
        };

        // This is tricky because MDEditor structure.
        // Let's try to position absolute relative to editorPane.
        // editorPane is relative? No, let's make it relative in CSS or inline.

        setPopupPos({
          top: coords.top - scrollTop + 20, // + height + padding
          left: coords.left - scrollLeft,
        });
        setFilterText(match[1]);
        setShowPopup(true);
        setActiveIndex(0);
      } else {
        setShowPopup(false);
      }
    },
    [],
  );

  const insertVariable = useCallback(
    (varName: string) => {
      if (!textareaEl) return;
      const value = textareaEl.value;
      const pos = textareaEl.selectionStart;
      const textBefore = value.slice(0, pos);
      const match = textBefore.match(VARIABLE_QUERY_RE);

      if (match) {
        const prefixLen = match[0].length;
        const newValue =
          value.slice(0, pos - prefixLen) + "$" + varName + value.slice(pos);
        handleEditorChange(newValue);
        setShowPopup(false);
        // Restore focus and cursor?
        // Updating value via props might lose focus or cursor pos in MDEditor depending on implementation.
        // MDEditor usually handles value updates well.
        // We might need to defer focus.
        setTimeout(() => {
          textareaEl.focus();
          const newPos = pos - prefixLen + 1 + varName.length;
          textareaEl.setSelectionRange(newPos, newPos);
        }, 10);
      }
    },
    [textareaEl, handleEditorChange],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      // Esc：关闭变量弹窗，或在仪表盘编辑模式下退出编辑
      if (e.key === "Escape") {
        if (showPopup) {
          e.preventDefault();
          setShowPopup(false);
          return;
        }
        if (canInlineEdit && isEditing) {
          e.preventDefault();
          handleExitEdit();
        }
        return;
      }
      if (showPopup && filteredVars.length > 0) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setActiveIndex((prev) => (prev + 1) % filteredVars.length);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setActiveIndex(
            (prev) => (prev - 1 + filteredVars.length) % filteredVars.length,
          );
        } else if (e.key === "Enter" || e.key === "Tab") {
          e.preventDefault();
          insertVariable(filteredVars[activeIndex].name);
        }
      }
    },
    [
      showPopup,
      filteredVars,
      activeIndex,
      insertVariable,
      canInlineEdit,
      isEditing,
      handleExitEdit,
    ],
  );

  const handleKeyUp = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      const ignoredKeys = new Set([
        "ArrowDown",
        "ArrowUp",
        "Enter",
        "Tab",
        "Escape",
      ]);
      if (ignoredKeys.has(e.key)) {
        return;
      }
      handleSelect(e);
    },
    [handleSelect],
  );

  // Click outside to close
  useEffect(() => {
    const onClick = () => setShowPopup(false);
    if (showPopup) {
      document.addEventListener("click", onClick);
    }
    return () => document.removeEventListener("click", onClick);
  }, [showPopup]);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current != null) {
        window.clearTimeout(blurTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isEditing) {
      return;
    }
    const timer = window.setTimeout(() => {
      const textarea = editorRef.current?.querySelector("textarea");
      if (textarea instanceof HTMLTextAreaElement) {
        textarea.focus();
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isEditing]);

  const editorTextareaProps = {
    onSelect: handleSelect,
    onKeyUp: handleKeyUp,
    onKeyDown: handleKeyDown,
    onClick: handleSelect,
  };

  const variablePopup = showPopup ? (
    <div
      className={styles.variablePopup}
      style={{ top: popupPos.top, left: popupPos.left }}
    >
      {filteredVars.map((v, i) => (
        <div
          key={v.id}
          className={classNames(styles.variableItem, {
            [styles.active]: i === activeIndex,
          })}
          onMouseDown={(e) => {
            e.preventDefault(); // Prevent blur
            insertVariable(v.name);
          }}
        >
          <span className={styles.variableName}>{v.name}</span>
          {v.system ? <SystemVarMark /> : null}
        </div>
      ))}
      {filteredVars.length === 0 && (
        <div
          className={styles.variableItem}
          style={{ color: "#999", cursor: "default" }}
        >
          No variables
        </div>
      )}
    </div>
  ) : null;

  const previewContent = (
    <div
      className={classNames(styles.content)}
      style={{
        ...fontStyle,
        overflowY: markdownProperty?.scroll ? "auto" : "hidden",
      }}
    >
      {blocks.map((b, i) =>
        renderBlock(b, i, {
          openLinksInNewTab: markdownProperty?.openLinksInNewTab,
        }),
      )}
    </div>
  );

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        {inConfig ? (
          <div
            className={styles.editorLayout}
            onMouseDown={(e) => e.stopPropagation()}
            ref={editorRef}
          >
            <div className={styles.editorPane}>
              <MDEditor
                value={content}
                onChange={handleEditorChange}
                preview="edit"
                height="100%"
                textareaProps={editorTextareaProps}
              />
              {variablePopup}
            </div>
            <div className={styles.previewPane}>{previewContent}</div>
          </div>
        ) : isEditing ? (
          <div
            className={styles.inlineEditLayout}
            onMouseDown={(e) => {
              e.stopPropagation();
              const target = e.target as HTMLElement;
              // 点工具栏或完成按钮时保持文本框焦点，避免误判为失焦
              if (target.closest("button, .w-md-editor-toolbar")) {
                e.preventDefault();
              }
            }}
            onBlur={handleEditorBlur}
            ref={editorRef}
          >
            <button
              type="button"
              className={classNames(styles.editToggle, styles.doneToggle)}
              title={i18n.text("block.markdown.inline.doneTitle")}
              onMouseDown={(e) => {
                // 避免抢焦点触发失焦退出，也避免事件落到标题拖拽层
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={handleExitEdit}
            >
              <AntIcons.CheckOutlined />
            </button>
            <div className={styles.inlineEditorPane}>
              <MDEditor
                value={draftContent}
                onChange={handleEditorChange}
                preview="edit"
                height="100%"
                textareaProps={editorTextareaProps}
              />
              {variablePopup}
            </div>
          </div>
        ) : (
          <div
            className={classNames(styles.previewHit, {
              [styles.editable]: canInlineEdit,
            })}
            title={
              canInlineEdit
                ? i18n.text("block.markdown.inline.editHint")
                : undefined
            }
            onDoubleClick={handlePreviewDoubleClick}
          >
            {canInlineEdit && (
              <button
                type="button"
                className={styles.editToggle}
                title={i18n.text("block.markdown.inline.edit")}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={handleEnterEdit}
              >
                <AntIcons.EditOutlined />
              </button>
            )}
            {previewContent}
          </div>
        )}
      </div>
    </BlockFrame>
  );
};

export default Markdown;
