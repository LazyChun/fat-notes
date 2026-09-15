import React, { useEffect, useMemo, useRef, useState } from "react";
import classNames from "classnames";
import styles from "./FatPPTStage.less";
import { clamp, createDefaultElement } from "../../FatPPT.utils";
import {
  FatPPTElement,
  FatPPTElementType,
  FatPPTMode,
  FatPPTSlide,
} from "../../FatPPT.types";
import FatPPTStageElement from "../FatPPTStageElement/FatPPTStageElement";

interface FatPPTStageProps {
  slide: FatPPTSlide;
  mode: FatPPTMode;
  readonly?: boolean;
  selectedElementId?: string;
  editingElementId?: string;
  onSelectElement: (elementId?: string) => void;
  onUpdateElement: (elementId: string, patch: Partial<FatPPTElement>) => void;
  onAddElement: (
    type: FatPPTElementType,
    patch?: Partial<FatPPTElement>,
  ) => void;
  onDeleteElement: (elementId: string) => void;
  onStartTextEditing: (elementId: string) => void;
  onEndTextEditing: () => void;
  i18n: I18nFn;
}

interface DragState {
  elementId: string;
  startClientX: number;
  startClientY: number;
  elementX: number;
  elementY: number;
}

type ResizeHandleDirection = "n" | "s" | "e" | "w" | "nw" | "ne" | "sw" | "se";

interface ResizeState {
  elementId: string;
  direction: ResizeHandleDirection;
  startClientX: number;
  startClientY: number;
  elementX: number;
  elementY: number;
  elementWidth: number;
  elementHeight: number;
}

interface RotateState {
  elementId: string;
  centerX: number;
  centerY: number;
  lastAngle: number;
  currentRotation: number;
}

const FatPPTStage: React.FC<FatPPTStageProps> = (props) => {
  const {
    slide,
    mode,
    readonly,
    selectedElementId,
    editingElementId,
    onSelectElement,
    onUpdateElement,
    onAddElement,
    onDeleteElement,
    onStartTextEditing,
    onEndTextEditing,
    i18n,
  } = props;
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [frameSize, setFrameSize] = useState({ width: 0, height: 0 });
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [resizeState, setResizeState] = useState<ResizeState | null>(null);
  const [rotateState, setRotateState] = useState<RotateState | null>(null);

  useEffect(() => {
    const target = frameRef.current;
    if (!target) {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) {
        return;
      }
      setFrameSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });
    observer.observe(target);
    return () => {
      observer.disconnect();
    };
  }, []);

  const scale = useMemo(() => {
    if (!frameSize.width || !frameSize.height) {
      return 1;
    }
    const widthScale = frameSize.width / slide.width;
    const heightScale = frameSize.height / slide.height;
    return Math.min(widthScale, heightScale, 1);
  }, [frameSize.height, frameSize.width, slide.height, slide.width]);

  const orderedElements = useMemo(() => {
    return [...slide.elements].sort(
      (left, right) => left.zIndex - right.zIndex,
    );
  }, [slide.elements]);

  useEffect(() => {
    if (!rotateState) {
      return;
    }
    const onMove = (event: PointerEvent) => {
      const { clientX, clientY } = event;
      setRotateState((current) => {
        if (!current) {
          return current;
        }
        const angle = Math.atan2(
          clientY - current.centerY,
          clientX - current.centerX,
        );
        const angleDeg = (angle * 180) / Math.PI;
        let deltaAngle = angleDeg - current.lastAngle;
        if (deltaAngle > 180) {
          deltaAngle -= 360;
        } else if (deltaAngle < -180) {
          deltaAngle += 360;
        }

        const rawRotation = current.currentRotation + deltaAngle;
        const displayRotation = event.shiftKey
          ? Math.round(rawRotation / 15) * 15
          : Math.round(rawRotation);
        const normalizedRotation = ((displayRotation % 360) + 360) % 360;

        onUpdateElement(current.elementId, {
          rotation: normalizedRotation,
        });

        return {
          ...current,
          lastAngle: angleDeg,
          currentRotation: rawRotation,
        };
      });
    };
    const onUp = () => {
      setRotateState(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [rotateState, onUpdateElement]);

  useEffect(() => {
    if (!dragState) {
      return;
    }
    const onMove = (event: PointerEvent) => {
      const nextScale = Math.max(scale, 0.1);
      const deltaX = (event.clientX - dragState.startClientX) / nextScale;
      const deltaY = (event.clientY - dragState.startClientY) / nextScale;
      const element = slide.elements.find(
        (item) => item.id === dragState.elementId,
      );
      if (!element) {
        return;
      }
      onUpdateElement(dragState.elementId, {
        x: clamp(
          dragState.elementX + deltaX,
          0,
          Math.max(slide.width - element.width, 0),
        ),
        y: clamp(
          dragState.elementY + deltaY,
          0,
          Math.max(slide.height - element.height, 0),
        ),
      });
    };
    const onUp = () => {
      setDragState(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [
    dragState,
    onUpdateElement,
    scale,
    slide.elements,
    slide.height,
    slide.width,
  ]);

  useEffect(() => {
    if (!resizeState) {
      return;
    }
    const onMove = (event: PointerEvent) => {
      const nextScale = Math.max(scale, 0.1);
      const deltaX = (event.clientX - resizeState.startClientX) / nextScale;
      const deltaY = (event.clientY - resizeState.startClientY) / nextScale;
      const element = slide.elements.find(
        (item) => item.id === resizeState.elementId,
      );
      if (!element) {
        return;
      }

      const minWidth = element.type === "text" ? 80 : 40;
      const minHeight = element.type === "text" ? 40 : 40;
      const nextRect = {
        x: resizeState.elementX,
        y: resizeState.elementY,
        width: resizeState.elementWidth,
        height: resizeState.elementHeight,
      };

      if (resizeState.direction.includes("e")) {
        nextRect.width = clamp(
          resizeState.elementWidth + deltaX,
          minWidth,
          Math.max(slide.width - resizeState.elementX, minWidth),
        );
      }

      if (resizeState.direction.includes("s")) {
        nextRect.height = clamp(
          resizeState.elementHeight + deltaY,
          minHeight,
          Math.max(slide.height - resizeState.elementY, minHeight),
        );
      }

      if (resizeState.direction.includes("w")) {
        nextRect.x = clamp(
          resizeState.elementX + deltaX,
          0,
          resizeState.elementX + resizeState.elementWidth - minWidth,
        );
        nextRect.width =
          resizeState.elementX + resizeState.elementWidth - nextRect.x;
      }

      if (resizeState.direction.includes("n")) {
        nextRect.y = clamp(
          resizeState.elementY + deltaY,
          0,
          resizeState.elementY + resizeState.elementHeight - minHeight,
        );
        nextRect.height =
          resizeState.elementY + resizeState.elementHeight - nextRect.y;
      }

      onUpdateElement(resizeState.elementId, nextRect);
    };
    const onUp = () => {
      setResizeState(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [
    onUpdateElement,
    resizeState,
    scale,
    slide.elements,
    slide.height,
    slide.width,
  ]);

  return (
    <div
      className={classNames(styles.container, {
        [styles.presentContainer]: mode === "present",
      })}
    >
      <div
        className={classNames(styles.frame, {
          [styles.presentFrame]: mode === "present",
        })}
        ref={frameRef}
      >
        <div
          className={styles.canvasWrapper}
          style={{
            width: slide.width * scale,
            height: slide.height * scale,
          }}
        >
          <div
            key={slide.id}
            className={classNames(styles.canvas, {
              [styles.present]: mode === "present",
              [styles.slideTransition]: true,
            })}
            style={
              {
                width: slide.width,
                height: slide.height,
                background: slide.backgroundColor,
                "--stage-scale": scale,
                transform: `scale(${scale})`,
                transformOrigin: "center center",
              } as React.CSSProperties
            }
            onClick={() => {
              if (editingElementId) {
                onEndTextEditing();
              }
              onSelectElement();
            }}
            onDragOver={(event) => {
              if (mode === "edit" && !readonly) {
                event.preventDefault();
              }
            }}
            onDrop={(event) => {
              if (mode !== "edit" || readonly) {
                return;
              }
              event.preventDefault();
              const addType = event.dataTransfer.getData(
                "fat-ppt-add-type",
              ) as FatPPTElementType;
              if (!addType) {
                return;
              }
              const shapeType = event.dataTransfer.getData(
                "fat-ppt-add-shape-type",
              );
              const rect = event.currentTarget.getBoundingClientRect();
              const next = createDefaultElement(addType);
              const x =
                (event.clientX - rect.left) / Math.max(scale, 0.1) -
                next.width / 2;
              const y =
                (event.clientY - rect.top) / Math.max(scale, 0.1) -
                next.height / 2;
              onAddElement(addType, {
                x: clamp(x, 0, Math.max(slide.width - next.width, 0)),
                y: clamp(y, 0, Math.max(slide.height - next.height, 0)),
                ...(shapeType ? { shapeType: shapeType as any } : {}),
              });
            }}
          >
            {orderedElements.map((element) => {
              return (
                <FatPPTStageElement
                  key={element.id}
                  element={element}
                  mode={mode}
                  i18n={i18n}
                  readonly={readonly}
                  scale={scale}
                  selected={selectedElementId === element.id}
                  editing={editingElementId === element.id}
                  onSelect={onSelectElement}
                  onTextEditStart={() => {
                    onStartTextEditing(element.id);
                  }}
                  onTextChange={(text) => {
                    onUpdateElement(element.id, { text });
                  }}
                  onDelete={onDeleteElement}
                  onPointerDown={(event, current) => {
                    if (
                      mode !== "edit" ||
                      readonly ||
                      current.locked ||
                      editingElementId === current.id
                    ) {
                      return;
                    }
                    setDragState({
                      elementId: current.id,
                      startClientX: event.clientX,
                      startClientY: event.clientY,
                      elementX: current.x,
                      elementY: current.y,
                    });
                  }}
                  onResizeStart={(event, current, direction) => {
                    if (mode !== "edit" || readonly || current.locked) {
                      return;
                    }
                    event.preventDefault();
                    event.stopPropagation();
                    onSelectElement(current.id);
                    setDragState(null);
                    setResizeState({
                      elementId: current.id,
                      direction,
                      startClientX: event.clientX,
                      startClientY: event.clientY,
                      elementX: current.x,
                      elementY: current.y,
                      elementWidth: current.width,
                      elementHeight: current.height,
                    });
                  }}
                  onRotateStart={(event, current) => {
                    if (mode !== "edit" || readonly || current.locked) {
                      return;
                    }
                    event.preventDefault();
                    event.stopPropagation();
                    onSelectElement(current.id);
                    setDragState(null);
                    setResizeState(null);
                    const el = document.querySelector(
                      `[data-element-id="${current.id}"]`,
                    );
                    const rect = el?.getBoundingClientRect();
                    if (!rect) return;

                    const centerX = rect.left + rect.width / 2;
                    const centerY = rect.top + rect.height / 2;

                    const angle = Math.atan2(
                      event.clientY - centerY,
                      event.clientX - centerX,
                    );
                    const startAngle = (angle * 180) / Math.PI;

                    setRotateState({
                      elementId: current.id,
                      centerX,
                      centerY,
                      lastAngle: startAngle,
                      currentRotation: current.rotation || 0,
                    });
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>
      {mode === "edit" && (
        <div className={styles.footer}>
          <span>
            {slide.width} × {slide.height}
          </span>
          <span>{i18n.text("fatPpt.drag.tip")}</span>
        </div>
      )}
    </div>
  );
};

export default FatPPTStage;
