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
  Node as SlateNode,
  Range,
  Text,
  Transforms,
} from "slate";
import { HistoryEditor, withHistory } from "slate-history";
import { CloseOutlined } from "@ant-design/icons";
import { message } from "antd";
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
import { isImageFile, picCacheUrl, uploadImageFile } from "@/utils/picCard";
import {
  buildEmbedSrc,
  isAcceptableVideoUrl,
  isVideoFile,
  normalizeVideoUrl,
  parseVideoEmbed,
  uploadVideoFile,
  videoCacheUrl,
  videoTooLarge,
} from "@/utils/videoCard";
import { useI18n } from "hooks";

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
const MEDIA_TYPES = new Set(["image", "video"]);

interface MediaFields {
  type?: string;
  url?: string;
  cacheKey?: string;
  ext?: string;
  fileName?: string;
  width?: number;
  height?: number;
}

type MediaResizeDir = "e" | "s" | "se";

interface MediaBox {
  width: number;
  height: number;
}

const MIN_MEDIA_SIZE = 48;
const MAX_MEDIA_SIZE = 4096;

const RESIZE_CURSOR: Record<MediaResizeDir, string> = {
  e: "ew-resize",
  s: "ns-resize",
  se: "nwse-resize",
};

const clampMediaSize = (value: number) =>
  Math.min(MAX_MEDIA_SIZE, Math.max(MIN_MEDIA_SIZE, Math.round(value)));

// 左右拖只改宽度，上下拖只改高度，右下角按当前比例一起缩放 - AgentCode
const nextMediaSize = (
  startWidth: number,
  startHeight: number,
  dx: number,
  dy: number,
  dir: MediaResizeDir,
): MediaBox => {
  if (dir === "e") {
    return {
      width: clampMediaSize(startWidth + dx),
      height: clampMediaSize(startHeight),
    };
  }
  if (dir === "s") {
    return {
      width: clampMediaSize(startWidth),
      height: clampMediaSize(startHeight + dy),
    };
  }
  const ratio = startWidth / Math.max(startHeight, 1);
  if (Math.abs(dx) / startWidth >= Math.abs(dy) / Math.max(startHeight, 1)) {
    const width = clampMediaSize(startWidth + dx);
    return { width, height: clampMediaSize(width / ratio) };
  }
  const height = clampMediaSize(startHeight + dy);
  return { width: clampMediaSize(height * ratio), height };
};

const readMediaBox = (media: MediaFields): MediaBox | null => {
  const { width, height } = media;
  if (
    typeof width !== "number" ||
    typeof height !== "number" ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }
  return { width, height };
};

const EMPTY_VALUE: Descendant[] = [
  { type: "paragraph", children: [{ text: "" }] },
] as unknown as Descendant[];

const cloneDescendants = (value: Descendant[]): Descendant[] => {
  try {
    const cloned = JSON.parse(JSON.stringify(value)) as Descendant[];
    if (Array.isArray(cloned) && cloned.length > 0) {
      return cloned;
    }
  } catch {
    // 无法序列化时退回空段落
  }
  return JSON.parse(JSON.stringify(EMPTY_VALUE)) as Descendant[];
};

const withMedia = <T extends Editor>(editor: T): T => {
  const { isVoid } = editor;
  editor.isVoid = (element) => {
    const type = (element as MediaFields).type;
    if (type && MEDIA_TYPES.has(type)) {
      return true;
    }
    return isVoid(element);
  };
  return editor;
};

const mediaSrc = (element: MediaFields) => {
  if (element.cacheKey && element.ext) {
    return element.type === "video"
      ? videoCacheUrl(element.cacheKey, element.ext)
      : picCacheUrl(element.cacheKey, element.ext);
  }
  return element.url || "";
};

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
  enableMedia?: boolean;
  toolbarClassName?: string;
  onUploadingChange?: (uploading: boolean) => void;
  onEscape?: () => void;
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

const MEDIA_HANDLES: { dir: MediaResizeDir; className: string }[] = [
  { dir: "e", className: styles.handleE },
  { dir: "s", className: styles.handleS },
  { dir: "se", className: styles.handleSe },
];

// void 媒体的 setNodes 会落到内部空文本上，直接写节点才能把宽高存下来 - AgentCode
const commitMediaBox = (
  editor: ReactEditor,
  element: RenderElementProps["element"],
  size: MediaBox,
) => {
  const path = ReactEditor.findPath(editor, element);
  const node = SlateNode.get(editor, path) as MediaFields;
  const properties: Record<string, unknown> = {};
  const newProperties: Record<string, unknown> = {};
  (["width", "height"] as const).forEach((key) => {
    if (node[key] !== size[key]) {
      properties[key] = node[key];
      newProperties[key] = size[key];
    }
  });
  if (Object.keys(newProperties).length === 0) {
    return;
  }
  editor.apply({
    type: "set_node",
    path,
    properties: properties as unknown as Partial<SlateNode>,
    newProperties: newProperties as unknown as Partial<SlateNode>,
  });
};

const RichTextMedia = (
  props: RenderElementProps & { editor: ReactEditor; readOnly: boolean },
) => {
  const { attributes, children, element, editor, readOnly } = props;
  const i18n = useI18n();
  const media = element as unknown as MediaFields;
  const type = media.type;
  const frameRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<MediaBox | null>(null);
  const dragRef = useRef<(() => MediaBox | null) | null>(null);
  const editorRef = useRef(editor);
  const elementRef = useRef(element);
  editorRef.current = editor;
  elementRef.current = element;

  const stored = readMediaBox(media);
  const size = draft ?? stored;

  useEffect(() => {
    return () => {
      const pending = dragRef.current?.() ?? null;
      dragRef.current = null;
      if (!pending) {
        return;
      }
      try {
        commitMediaBox(editorRef.current, elementRef.current, pending);
      } catch (error) {
        console.error(error);
      }
    };
  }, []);

  const remove = () => {
    const path = ReactEditor.findPath(editor, element);
    Transforms.removeNodes(editor, { at: path });
  };

  const startResize = (
    event: React.PointerEvent<HTMLDivElement>,
    dir: MediaResizeDir,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const previous = dragRef.current?.() ?? null;
    if (previous) {
      try {
        commitMediaBox(editor, element, previous);
      } catch (error) {
        console.error(error);
      }
    }
    const frame = frameRef.current;
    if (!frame) {
      return;
    }
    const rect = frame.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) {
      return;
    }
    const startWidth = rect.width;
    const startHeight = rect.height;
    const originX = event.clientX;
    const originY = event.clientY;
    let latest: MediaBox = {
      width: Math.round(startWidth),
      height: Math.round(startHeight),
    };
    setDraft(latest);

    const shield = document.createElement("div");
    shield.style.position = "fixed";
    shield.style.inset = "0";
    shield.style.zIndex = "10000";
    shield.style.cursor = RESIZE_CURSOR[dir];
    shield.style.touchAction = "none";
    document.body.appendChild(shield);
    const previousUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = "none";

    const swallowClick = (clickEvent: MouseEvent) => {
      clickEvent.preventDefault();
      clickEvent.stopPropagation();
      window.removeEventListener("click", swallowClick, true);
    };
    window.addEventListener("click", swallowClick, true);

    let stopped = false;
    const stop = () => {
      if (stopped) {
        return null;
      }
      stopped = true;
      shield.removeEventListener("pointermove", onMove);
      shield.removeEventListener("pointerup", finish);
      shield.removeEventListener("pointercancel", finish);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      window.removeEventListener("blur", finish);
      shield.remove();
      document.body.style.userSelect = previousUserSelect;
      // click 在 pointerup 之后同步发出，下一拍再摘掉，避免误伤下一次点击 - AgentCode
      window.setTimeout(() => {
        window.removeEventListener("click", swallowClick, true);
      }, 0);
      if (dragRef.current === stop) {
        dragRef.current = null;
      }
      return latest;
    };
    const onMove = (moveEvent: PointerEvent) => {
      moveEvent.preventDefault();
      latest = nextMediaSize(
        startWidth,
        startHeight,
        moveEvent.clientX - originX,
        moveEvent.clientY - originY,
        dir,
      );
      setDraft(latest);
    };
    const finish = () => {
      const pending = stop();
      if (!pending) {
        return;
      }
      const unchanged =
        pending.width === Math.round(startWidth) &&
        pending.height === Math.round(startHeight);
      if (unchanged) {
        setDraft(null);
        return;
      }
      try {
        commitMediaBox(editor, element, pending);
      } catch (error) {
        console.error(error);
      }
      setDraft(null);
    };

    dragRef.current = stop;
    shield.addEventListener("pointermove", onMove);
    shield.addEventListener("pointerup", finish);
    shield.addEventListener("pointercancel", finish);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    window.addEventListener("blur", finish);
  };

  const src = mediaSrc(media);
  const embed = type === "video" && media.url ? parseVideoEmbed(media.url) : null;

  return (
    <div
      {...attributes}
      className={classNames(styles.media, {
        [styles.mediaEditable]: !readOnly,
      })}
    >
      <div
        ref={frameRef}
        contentEditable={false}
        className={classNames(styles.mediaBody, {
          [styles.sized]: !!size,
          [styles.editable]: !readOnly,
          [styles.resizing]: !!draft,
        })}
        style={size ? { width: size.width, height: size.height } : undefined}
        onMouseDown={(event) => {
          if (readOnly) {
            event.stopPropagation();
          }
        }}
      >
        {type === "image" ? (
          <img src={src} alt={media.fileName || ""} draggable={false} />
        ) : embed ? (
          <iframe
            src={buildEmbedSrc(embed)}
            title={media.fileName || "video"}
            allow="fullscreen; autoplay; encrypted-media"
            allowFullScreen
          />
        ) : (
          <video src={src} controls playsInline draggable={false} />
        )}
        {readOnly
          ? null
          : MEDIA_HANDLES.map((handle) => (
              <div
                key={handle.dir}
                className={classNames(styles.resizeHandle, handle.className)}
                title={i18n.text("block.richText.toolbar.resizeMedia")}
                onMouseDown={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                }}
                onPointerDown={(event) => startResize(event, handle.dir)}
              />
            ))}
        {readOnly ? null : (
          <button
            type="button"
            className={styles.mediaRemove}
            title={i18n.text("block.richText.toolbar.removeMedia")}
            contentEditable={false}
            onMouseDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              remove();
            }}
          >
            <CloseOutlined />
          </button>
        )}
      </div>
      {children}
    </div>
  );
};

const RenderElement = (
  props: RenderElementProps & { editor: ReactEditor; readOnly: boolean },
) => {
  const { attributes, children, element } = props;
  const type = (element as unknown as MediaFields).type;

  if (type === "image" || type === "video") {
    return <RichTextMedia {...props} />;
  }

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
    enableMedia = false,
    toolbarClassName,
    onUploadingChange,
    onEscape,
    onBlur,
  } = props;

  const i18n = useI18n();
  const [editor] = useState(() =>
    withMedia(withHistory(withReact(createEditor()))),
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const selectionRef = useRef<Range | null>(null);
  const pendingRef = useRef(0);
  const [uploading, setUploading] = useState(false);

  const mutableValue = useMemo(
    () =>
      cloneDescendants(
        Array.isArray(value) && value.length ? value : EMPTY_VALUE,
      ),
    // 只在切换编辑器时取初始值，输入过程中不能跟着 props 重置
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slateKey],
  );

  useEffect(() => {
    if (HistoryEditor.isHistoryEditor(editor)) {
      editor.history = { undos: [], redos: [] };
    }
  }, [editor, slateKey]);

  const renderElement = useCallback(
    (p: RenderElementProps) => {
      return <RenderElement {...p} editor={editor} readOnly={readOnly} />;
    },
    [editor, readOnly],
  );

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

      if (e.key === "Escape" && onEscape) {
        e.preventDefault();
        e.stopPropagation();
        onEscape();
        return;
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
      onEscape,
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

  const captureSelection = useCallback(() => {
    const sel = editor.selection;
    if (!sel) {
      selectionRef.current = null;
      return;
    }
    selectionRef.current = {
      anchor: { path: [...sel.anchor.path], offset: sel.anchor.offset },
      focus: { path: [...sel.focus.path], offset: sel.focus.offset },
    };
  }, [editor]);

  const setBusy = useCallback(
    (delta: number) => {
      pendingRef.current = Math.max(0, pendingRef.current + delta);
      const busy = pendingRef.current > 0;
      setUploading(busy);
      onUploadingChange?.(busy);
    },
    [onUploadingChange],
  );

  const insertMedia = useCallback(
    (node: Descendant) => {
      ReactEditor.focus(editor);
      const saved = selectionRef.current;
      if (saved) {
        try {
          Transforms.select(editor, saved);
        } catch {
          // 选区已失效时改插到文末
        }
      }
      if (!editor.selection) {
        try {
          Transforms.select(editor, Editor.end(editor, []));
        } catch {
          return;
        }
      }
      try {
        Transforms.insertNodes(editor, node);
        const after = editor.selection
          ? Editor.after(editor, editor.selection)
          : null;
        if (!after) {
          Transforms.insertNodes(editor, {
            type: "paragraph",
            children: [{ text: "" }],
          } as unknown as Descendant);
        }
      } catch (error) {
        console.error(error);
      }
    },
    [editor],
  );

  const uploadImage = useCallback(
    async (file: File) => {
      if (!enableMedia || readOnly) {
        return;
      }
      if (!isImageFile(file)) {
        message.warning(i18n.text("block.pic.drop.notImage"));
        return;
      }
      setBusy(1);
      try {
        const uploaded = await uploadImageFile(file);
        insertMedia({
          type: "image",
          cacheKey: uploaded.cacheKey,
          ext: uploaded.ext,
          fileName: file.name,
          children: [{ text: "" }],
        } as unknown as Descendant);
      } catch (error) {
        console.error(error);
        message.error(i18n.text("block.pic.config.uploadFailed"));
      } finally {
        setBusy(-1);
      }
    },
    [enableMedia, i18n, insertMedia, readOnly, setBusy],
  );

  const uploadVideo = useCallback(
    async (file: File) => {
      if (!enableMedia || readOnly) {
        return;
      }
      if (!isVideoFile(file)) {
        message.warning(i18n.text("block.video.config.notVideo"));
        return;
      }
      if (videoTooLarge(file)) {
        message.warning(i18n.text("block.video.config.tooLarge"));
        return;
      }
      setBusy(1);
      try {
        const uploaded = await uploadVideoFile(file);
        insertMedia({
          type: "video",
          cacheKey: uploaded.cacheKey,
          ext: uploaded.ext,
          fileName: file.name,
          children: [{ text: "" }],
        } as unknown as Descendant);
      } catch (error) {
        console.error(error);
        message.error(i18n.text("block.video.config.uploadFailed"));
      } finally {
        setBusy(-1);
      }
    },
    [enableMedia, i18n, insertMedia, readOnly, setBusy],
  );

  const insertImageUrl = useCallback(
    (url: string) => {
      const next = url.trim();
      if (!next) {
        return;
      }
      insertMedia({
        type: "image",
        url: next,
        children: [{ text: "" }],
      } as unknown as Descendant);
    },
    [insertMedia],
  );

  const insertVideoUrl = useCallback(
    (url: string) => {
      const next = url.trim();
      if (!isAcceptableVideoUrl(next)) {
        message.error(i18n.text("block.video.config.invalidUrl"));
        return;
      }
      insertMedia({
        type: "video",
        url: normalizeVideoUrl(next),
        children: [{ text: "" }],
      } as unknown as Descendant);
    },
    [i18n, insertMedia],
  );

  const consumeMediaFiles = useCallback(
    (files: File[]) => {
      files.forEach((file) => {
        if (isImageFile(file)) {
          void uploadImage(file);
          return;
        }
        if (isVideoFile(file)) {
          void uploadVideo(file);
        }
      });
    },
    [uploadImage, uploadVideo],
  );

  return (
    <div
      className={classNames(styles.container, className, {
        [styles.hasFloatingToolbar]: floatingToolbar,
      })}
      ref={containerRef}
    >
      {enableMedia ? (
        <>
          <input
            ref={imageInputRef}
            className={styles.fileInput}
            type="file"
            accept="image/*"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) {
                void uploadImage(file);
              }
            }}
          />
          <input
            ref={videoInputRef}
            className={styles.fileInput}
            type="file"
            accept="video/mp4,video/webm,video/ogg,video/quicktime,.mp4,.webm,.ogg,.mov,.m4v"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) {
                void uploadVideo(file);
              }
            }}
          />
        </>
      ) : null}
      <Slate
        key={slateKey}
        editor={editor}
        initialValue={mutableValue}
        onChange={(v) => {
          const docChanged = editor.operations.some(
            (op) => op.type !== "set_selection",
          );
          if (docChanged) {
            onChange?.(cloneDescendants(v));
          }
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
              className={toolbarClassName}
              enableMedia={enableMedia}
              mediaUploading={uploading}
              onMediaOpen={captureSelection}
              onUploadImage={() => imageInputRef.current?.click()}
              onUploadVideo={() => videoInputRef.current?.click()}
              onInsertImageUrl={insertImageUrl}
              onInsertVideoUrl={insertVideoUrl}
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
          onPaste={(e) => {
            if (!enableMedia || readOnly) {
              return;
            }
            const files = Array.from(e.clipboardData?.files || []);
            if (!files.some((file) => isImageFile(file) || isVideoFile(file))) {
              return;
            }
            e.preventDefault();
            consumeMediaFiles(files);
          }}
          onDragOver={(e) => {
            if (!enableMedia || readOnly) {
              return;
            }
            if (Array.from(e.dataTransfer?.types || []).includes("Files")) {
              e.preventDefault();
            }
          }}
          onDrop={(e) => {
            if (!enableMedia || readOnly) {
              return;
            }
            const files = Array.from(e.dataTransfer?.files || []);
            if (!files.some((file) => isImageFile(file) || isVideoFile(file))) {
              return;
            }
            e.preventDefault();
            captureSelection();
            consumeMediaFiles(files);
          }}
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
