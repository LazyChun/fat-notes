import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Descendant, Element as SlateElement, Text as SlateText } from "slate";
import { CheckOutlined, EditOutlined } from "@ant-design/icons";
import { message } from "antd";
import { isEqual } from "lodash";
import classNames from "classnames";
import styles from "./RichText.less";
import { BlockFrame } from "../";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { onSaveBoard, onUpdateBlock } from "reducers/board/boardSlice";
import { FatRichTextEditor } from "components";
import { useI18n, useBlockInputBindings } from "hooks";
import { replaceDollarTokens } from "@/utils/boardVariable";
import { BlockContext } from "contexts";

interface RichTextProps {
  item: Block.Item;
  inConfig?: boolean;
}

const EMPTY_CONTENT: Descendant[] = [
  {
    type: "paragraph",
    children: [{ text: "" }],
  },
] as unknown as Descendant[];

const LEGACY_PLACEHOLDERS = new Set([
  "This is a Rich Text card.",
  "A line of text in a paragraph.",
]);

const emptyContent = (): Descendant[] =>
  JSON.parse(JSON.stringify(EMPTY_CONTENT)) as Descendant[];

const isLegacyPlaceholder = (content: unknown) => {
  if (!Array.isArray(content) || content.length !== 1) {
    return false;
  }
  const block = content[0] as {
    type?: string;
    children?: { text?: string }[];
  };
  if (block?.type !== "paragraph" || block.children?.length !== 1) {
    return false;
  }
  return LEGACY_PLACEHOLDERS.has(block.children[0]?.text || "");
};

const normalizeContent = (content: unknown): Descendant[] => {
  if (isLegacyPlaceholder(content) || !Array.isArray(content) || content.length === 0) {
    return emptyContent();
  }
  try {
    return JSON.parse(JSON.stringify(content)) as Descendant[];
  } catch {
    return emptyContent();
  }
};

const substituteRichText = (
  value: Descendant[],
  inputValues?: Record<string, unknown>,
): Descendant[] => {
  if (!inputValues || Object.keys(inputValues).length === 0) {
    return value;
  }
  const substituteString = (input: string) =>
    replaceDollarTokens(input, inputValues);
  const mapNode = (node: Descendant): Descendant => {
    if (SlateText.isText(node)) {
      const nextText = substituteString(node.text);
      if (nextText === node.text) {
        return node;
      }
      return { ...node, text: nextText };
    }
    if (SlateElement.isElement(node)) {
      const nextChildren = node.children.map(mapNode);
      const changed = nextChildren.some((child, index) => child !== node.children[index]);
      if (!changed) {
        return node;
      }
      return { ...node, children: nextChildren };
    }
    return node;
  };
  return value.map(mapNode);
};

const contentKey = (content: unknown) => {
  try {
    return JSON.stringify(content ?? null);
  } catch {
    return "";
  }
};

const OUTSIDE_EDIT_SELECTOR =
  "[data-rich-text-popover], .ant-popover, .ant-color-picker, .ant-dropdown";

const RichText = (props: RichTextProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const { readonly } = useContext(BlockContext);
  const { inputVars, inputValues } = useBlockInputBindings({ bConfig: item });
  const liveContent = useAppSelector((state) => {
    if (!inConfig) {
      return undefined;
    }
    const current = state.blockEdit.currentBlock;
    if (!current || current.id !== item.id) {
      return undefined;
    }
    return current.options?.richText?.content;
  });

  const source =
    liveContent !== undefined ? liveContent : item.options?.richText?.content;
  const sourceKey = contentKey(source);
  const normalized = useMemo(
    () => normalizeContent(source),
    // 内容序列化结果不变时沿用同一份文档，避免编辑器被旧引用重置
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sourceKey],
  );
  const substituted = useMemo(
    () => substituteRichText(normalized, inputValues),
    [inputValues, normalized],
  );

  const canInlineEdit = !inConfig && !readonly;
  const [isEditing, setIsEditing] = useState(false);
  const editingRef = useRef(false);
  const uploadingRef = useRef(false);
  const editRootRef = useRef<HTMLDivElement>(null);
  const draftRef = useRef<Descendant[]>(normalized);
  const itemRef = useRef(item);
  const liveRef = useRef(liveContent);
  itemRef.current = item;
  liveRef.current = liveContent;

  useEffect(() => {
    if (!inConfig) {
      return;
    }
    const raw = liveRef.current ?? itemRef.current.options?.richText?.content;
    if (!isLegacyPlaceholder(raw)) {
      return;
    }
    dispatch(
      onUpdateEditBlock({
        path: "options.richText.content",
        value: emptyContent(),
      }),
    );
  }, [dispatch, inConfig, item.id]);

  const handleChange = useCallback(
    (value: Descendant[]) => {
      if (inConfig) {
        dispatch(
          onUpdateEditBlock({
            path: "options.richText.content",
            value,
          }),
        );
        return;
      }
      if (editingRef.current) {
        draftRef.current = value;
      }
    },
    [dispatch, inConfig],
  );

  const handleEnterEdit = useCallback(() => {
    if (!canInlineEdit) {
      return;
    }
    draftRef.current = normalized;
    editingRef.current = true;
    setIsEditing(true);
  }, [canInlineEdit, normalized]);

  const handleExitEdit = useCallback(() => {
    if (!editingRef.current || uploadingRef.current) {
      return;
    }
    editingRef.current = false;
    setIsEditing(false);
    const current = itemRef.current;
    const raw = current.options?.richText?.content;
    const prev = normalizeContent(raw);
    const next = draftRef.current;
    if (isEqual(prev, next) && !isLegacyPlaceholder(raw)) {
      return;
    }
    const updatedItem: Block.Item = {
      ...current,
      options: {
        ...current.options,
        richText: {
          ...current.options?.richText,
          content: next as unknown as BlockOptions.RichTextNode[],
        },
      },
    };
    dispatch(onUpdateBlock(updatedItem));
    void dispatch(onSaveBoard({ id: current.boardId })).then((saved) => {
      if (onSaveBoard.rejected.match(saved)) {
        message.error(i18n.text("common.save.failed"));
      }
    });
  }, [dispatch, i18n]);

  useEffect(() => {
    if (!isEditing) {
      return;
    }
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target;
      const element =
        target instanceof Element
          ? target
          : target instanceof globalThis.Node
            ? target.parentElement
            : null;
      if (element?.closest(OUTSIDE_EDIT_SELECTOR)) {
        return;
      }
      const root = editRootRef.current;
      if (root && element && root.contains(element)) {
        return;
      }
      handleExitEdit();
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [handleExitEdit, isEditing]);

  const handlePreviewDoubleClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (!canInlineEdit) {
        return;
      }
      const target = event.target as HTMLElement;
      if (target.closest("video, img, iframe, button, a")) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      handleEnterEdit();
    },
    [canInlineEdit, handleEnterEdit],
  );

  const variableKey = contentKey(inputValues);
  const slateKey = inConfig
    ? `cfg:${item.id}`
    : isEditing
      ? `edit:${item.id}`
      : `view:${item.id}:${sourceKey}:${variableKey}`;
  const editorValue = inConfig || isEditing ? normalized : substituted;

  const editor = (
    <FatRichTextEditor
      slateKey={slateKey}
      value={editorValue}
      onChange={handleChange}
      readOnly={!inConfig && !isEditing}
      showToolbar={!!inConfig || isEditing}
      placeholder={i18n.text("block.richText.placeholder")}
      enableVariableInput={!!inConfig || isEditing}
      variableOptions={inputVars}
      enableMedia={!!inConfig || isEditing}
      autoFocus={isEditing}
      stopMouseDownPropagation={!!inConfig || isEditing}
      toolbarClassName={isEditing ? styles.inlineToolbar : undefined}
      onEscape={isEditing ? handleExitEdit : undefined}
      onUploadingChange={(uploading) => {
        uploadingRef.current = uploading;
      }}
    />
  );

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={styles.container}>
        {inConfig ? (
          editor
        ) : isEditing ? (
          <div
            className={styles.inlineEdit}
            ref={editRootRef}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className={classNames(styles.editToggle, styles.doneToggle)}
              title={i18n.text("block.richText.inline.doneTitle")}
              onMouseDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
              }}
              onClick={handleExitEdit}
            >
              <CheckOutlined />
            </button>
            {editor}
          </div>
        ) : (
          <div
            className={classNames(styles.previewHit, {
              [styles.editable]: canInlineEdit,
            })}
            title={
              canInlineEdit
                ? i18n.text("block.richText.inline.editHint")
                : undefined
            }
            onDoubleClick={handlePreviewDoubleClick}
          >
            {canInlineEdit ? (
              <button
                type="button"
                className={styles.editToggle}
                title={i18n.text("block.richText.inline.edit")}
                onMouseDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  handleEnterEdit();
                }}
              >
                <EditOutlined />
              </button>
            ) : null}
            {editor}
          </div>
        )}
      </div>
    </BlockFrame>
  );
};

export default RichText;
