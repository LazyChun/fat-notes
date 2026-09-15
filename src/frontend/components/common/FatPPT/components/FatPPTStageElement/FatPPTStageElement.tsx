import React, { useMemo } from "react";
import classNames from "classnames";
import { motion } from "framer-motion";
import styles from "./FatPPTStageElement.less";
import { FatPPTElement, FatPPTMode } from "../../FatPPT.types";
import { ShapeIcon } from "../../FatPPT.shapes";
import { FatRichTextEditor, RightMenu } from "components";
import { Descendant } from "slate";
import { DeleteOutlined } from "@ant-design/icons";

type ResizeHandleDirection = "n" | "s" | "e" | "w" | "nw" | "ne" | "sw" | "se";

interface FatPPTStageElementProps {
  element: FatPPTElement;
  mode: FatPPTMode;
  i18n: I18nFn;
  selected?: boolean;
  editing?: boolean;
  readonly?: boolean;
  scale: number;
  onSelect: (elementId: string) => void;
  onPointerDown: (
    event: React.PointerEvent<HTMLDivElement>,
    element: FatPPTElement,
  ) => void;
  onResizeStart: (
    event: React.PointerEvent<HTMLDivElement>,
    element: FatPPTElement,
    direction: ResizeHandleDirection,
  ) => void;
  onRotateStart?: (
    event: React.PointerEvent<HTMLDivElement>,
    element: FatPPTElement,
  ) => void;
  onTextChange: (text: string) => void;
  onTextEditStart: () => void;
  onDelete: (elementId: string) => void;
}

const getInitialByAnimation = (type: FatPPTElement["animation"]["type"]) => {
  if (type === "fade") {
    return { opacity: 0 };
  }
  if (type === "slide-left") {
    return { opacity: 0, x: 40 };
  }
  if (type === "slide-up") {
    return { opacity: 0, y: 40 };
  }
  if (type === "zoom") {
    return { opacity: 0, scale: 0.88 };
  }
  return false;
};

const FatPPTStageElement: React.FC<FatPPTStageElementProps> = (props) => {
  const {
    element,
    mode,
    i18n,
    selected,
    editing,
    readonly,
    scale,
    onSelect,
    onPointerDown,
    onResizeStart,
    onRotateStart,
    onTextChange,
    onTextEditStart,
    onDelete,
  } = props;

  const canEditText = element.type === "text" && mode === "edit" && !readonly;
  const isEditing = editing && canEditText;
  const showSelectionFrame =
    mode === "edit" && !readonly && (selected || isEditing);
  const showResizeHandles = showSelectionFrame && !element.locked;
  const handleScale = 1 / Math.max(scale, 0.1);

  const shadow = useMemo(() => {
    const current = element.style.shadow;
    if (!current) {
      return undefined;
    }
    return `${current.x || 0}px ${current.y || 0}px ${current.blur || 0}px ${current.color || "rgba(15, 23, 42, 0.12)"}`;
  }, [element.style.shadow]);

  const border = useMemo(() => {
    if (element.type === "shape") {
      return undefined;
    }
    const current = element.style.border;
    if (!current) {
      return undefined;
    }
    return `${current.width || 0}px ${current.style || "solid"} ${current.color || "transparent"}`;
  }, [element.style.border, element.type]);

  const commonStyle: React.CSSProperties = {
    left: element.x,
    top: element.y,
    width: element.width,
    height: element.height,
    zIndex: element.zIndex,
    opacity: element.style.opacity ?? 1,
    borderRadius:
      element.type === "shape"
        ? 0
        : element.shapeType === "ellipse"
          ? 9999
          : (element.style.borderRadius ?? 12),
    boxShadow: element.type === "shape" ? undefined : shadow,
    filter:
      element.type === "shape" && shadow ? `drop-shadow(${shadow})` : undefined,
    border,
    cursor: isEditing
      ? "text"
      : mode === "edit" && !readonly && !element.locked
        ? "grab"
        : "default",
  };

  const handleDirections: ResizeHandleDirection[] = [
    "nw",
    "n",
    "ne",
    "e",
    "se",
    "s",
    "sw",
    "w",
  ];

  const body = (() => {
    if (element.type === "image") {
      return element.src ? (
        <img
          className={styles.image}
          src={element.src}
          alt={element.alt || element.name}
          draggable={false}
        />
      ) : (
        <div className={styles.placeholder}>
          {i18n.text("fatPpt.placeholder.image")}
        </div>
      );
    }
    if (element.type === "shape") {
      return (
        <div className={styles.shape}>
          <ShapeIcon
            type={element.shapeType || "rectangle"}
            fill={element.style.fill || "#e6f4ff"}
            stroke={
              element.style.stroke ||
              element.style.border?.color ||
              "transparent"
            }
            strokeWidth={
              element.style.strokeWidth || element.style.border?.width || 0
            }
          />
        </div>
      );
    }

    const parsedRichText = (() => {
      if (!element.text)
        return [
          {
            type: "paragraph",
            children: [{ text: "" }],
          } as unknown as Descendant,
        ];
      try {
        const parsed = JSON.parse(element.text);
        if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].children) {
          return parsed as Descendant[];
        }
      } catch (e) {
        // ignore
      }
      return [
        {
          type: "paragraph",
          children: [{ text: element.text }],
        } as unknown as Descendant,
      ];
    })();

    return (
      <div
        className={styles.text}
        style={{
          color: element.style.color,
          fontSize: element.style.fontSize,
          fontWeight: element.style.fontWeight,
          fontFamily: element.style.fontFamily,
          lineHeight: element.style.lineHeight,
          textAlign: element.style.textAlign,
          background: element.style.backgroundColor,
          pointerEvents: canEditText ? "auto" : "none",
          userSelect: isEditing ? "text" : "none",
          cursor: isEditing ? "text" : commonStyle.cursor,
        }}
        onDoubleClickCapture={(event) => {
          if (!isEditing && canEditText) {
            event.stopPropagation();
            onTextEditStart();
          }
        }}
        onPointerDown={(event) => {
          if (isEditing) {
            event.stopPropagation();
          }
        }}
        onMouseDown={(event) => {
          if (isEditing) {
            event.stopPropagation();
          }
        }}
        onClick={(event) => {
          if (isEditing) {
            event.stopPropagation();
          }
        }}
        onDoubleClick={(event) => {
          if (isEditing) {
            event.stopPropagation();
          }
        }}
        onPointerUp={(event) => {
          if (isEditing) {
            event.stopPropagation();
          }
        }}
        onMouseUp={(event) => {
          if (isEditing) {
            event.stopPropagation();
          }
        }}
      >
        <FatRichTextEditor
          value={parsedRichText}
          readOnly={!isEditing}
          autoFocus={isEditing}
          showToolbar={isEditing}
          floatingToolbar={true}
          stopMouseDownPropagation={isEditing}
          onChange={(val: Descendant[]) => {
            onTextChange(JSON.stringify(val));
          }}
          slateKey={`${element.id}-${isEditing ? "edit" : "view"}`}
          className={
            isEditing ? styles.editingRichText : styles.readonlyRichText
          }
        />
      </div>
    );
  })();

  const motionInitial =
    mode === "present" ? getInitialByAnimation(element.animation.type) : false;
  const motionTransition = {
    duration: element.animation.duration,
    delay: element.animation.delay,
  };

  const canShowImageRightMenu =
    element.type === "image" && mode === "edit" && !readonly;
  const rightMenuItems: UI.RightMenuItem[] = canShowImageRightMenu
    ? [
        {
          id: "delete",
          title: i18n.text("common.delete"),
          icon: <DeleteOutlined />,
          onClick: () => {
            onDelete(element.id);
          },
        },
      ]
    : [];

  const content = (
    <motion.div
      className={styles.container}
      data-element-id={element.id}
      style={commonStyle}
      initial={motionInitial}
      animate={{
        opacity: element.style.opacity ?? 1,
        x: 0,
        y: 0,
        scale: 1,
        rotate: element.rotation || 0,
      }}
      transition={motionTransition}
      onClick={(event) => {
        if (!editing) {
          event.stopPropagation();
          if (!selected) {
            onSelect(element.id);
          }
        }
      }}
      onDoubleClick={(event) => {
        if (!editing) {
          event.stopPropagation();
          if (mode === "edit" && !readonly && element.type === "text") {
            onTextEditStart();
          }
        }
      }}
      onPointerDown={(event) => {
        if (!editing) {
          event.stopPropagation();
          if (!selected) {
            onSelect(element.id);
          }
          onPointerDown(event, element);
        }
      }}
      onMouseDown={(event) => {
        if (!editing) {
          event.stopPropagation();
          if (!selected) {
            onSelect(element.id);
          }
        }
      }}
      onContextMenu={(event) => {
        if (!editing) {
          event.stopPropagation();
          if (!selected) {
            onSelect(element.id);
          }
        }
      }}
    >
      <div className={styles.inner}>{body}</div>
      {showSelectionFrame && (
        <div
          className={classNames(styles.selectionFrame, {
            [styles.textSelectionFrame]: element.type === "text",
          })}
        >
          {showResizeHandles && (
            <>
              <div
                className={styles.rotateHandleLine}
                style={{
                  transform: `translateX(-50%) scaleY(${handleScale})`,
                  bottom: `calc(100% + ${4 * handleScale}px)`,
                }}
              />
              <div
                className={styles.rotateHandle}
                style={{
                  transform: `translate(-50%, -50%) scale(${handleScale})`,
                  top: `calc(0px - ${24 * handleScale}px)`,
                }}
                onPointerDown={(event) => {
                  event.stopPropagation();
                  onRotateStart?.(event, element);
                }}
              />
              {handleDirections.map((direction) => (
                <div
                  key={direction}
                  className={classNames(styles.resizeHandle, styles[direction])}
                  style={{
                    transform: `translate(-50%, -50%) scale(${handleScale})`,
                  }}
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    onResizeStart(event, element, direction);
                  }}
                />
              ))}
            </>
          )}
        </div>
      )}
      {selected && mode === "edit" && !readonly && (
        <div
          className={styles.badge}
          style={{
            transform: `scale(${1 / Math.max(scale, 0.1)})`,
            transformOrigin: "top left",
          }}
        >
          {element.name}
        </div>
      )}
    </motion.div>
  );

  if (!canShowImageRightMenu) {
    return content;
  }

  return <RightMenu items={rightMenuItems}>{content}</RightMenu>;
};

export default FatPPTStageElement;
