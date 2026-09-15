import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import classNames from "classnames";
import {
  FullscreenExitOutlined,
  LeftOutlined,
  RightOutlined,
} from "@ant-design/icons";
import { Button, Empty, Space, Tooltip, message } from "antd";
import { useI18n } from "hooks";
import styles from "./FatPPT.less";
import {
  FatPPTPropertyPanel,
  FatPPTSlideList,
  FatPPTStage,
  FatPPTToolbar,
} from "./components";
import {
  clamp,
  createDefaultDocument,
  createDefaultElement,
  createDefaultSlide,
  normalizeFatPPTDocument,
  withSortedElements,
} from "./FatPPT.utils";
import {
  FatPPTDocument,
  FatPPTElement,
  FatPPTElementType,
  FatPPTMode,
  FatPPTProps,
  FatPPTSlide,
} from "./FatPPT.types";

const IMAGE_PICKER_ACCEPT =
  "image/png,image/jpeg,image/jpg,image/gif,image/webp,image/svg+xml,image/bmp";
const MAX_IMAGE_WIDTH = 420;
const MAX_IMAGE_HEIGHT = 240;

const readFileAsDataUrl = (file: File) => {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
        return;
      }
      reject(new Error("invalid-image-data"));
    };
    reader.onerror = () => {
      reject(reader.error || new Error("read-image-failed"));
    };
    reader.readAsDataURL(file);
  });
};

const readImageSize = (src: string) => {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      resolve({
        width: image.naturalWidth || MAX_IMAGE_WIDTH,
        height: image.naturalHeight || MAX_IMAGE_HEIGHT,
      });
    };
    image.onerror = () => {
      reject(new Error("load-image-failed"));
    };
    image.src = src;
  });
};

const fitImageSize = (width: number, height: number) => {
  if (!width || !height) {
    return {
      width: MAX_IMAGE_WIDTH,
      height: MAX_IMAGE_HEIGHT,
    };
  }
  const ratio = Math.min(MAX_IMAGE_WIDTH / width, MAX_IMAGE_HEIGHT / height, 1);
  return {
    width: Math.max(Math.round(width * ratio), 40),
    height: Math.max(Math.round(height * ratio), 40),
  };
};

const FatPPT: React.FC<FatPPTProps> = (props) => {
  const {
    document,
    mode,
    className,
    style,
    height = "100%",
    readonly,
    showSidebar = true,
    showProperties = true,
    defaultActiveSlideIndex = 0,
    activeSlideIndex,
    onActiveSlideChange,
    onDocumentChange,
    onModeChange,
  } = props;
  const i18n = useI18n();
  const [docState, setDocState] = useState<FatPPTDocument>(() => {
    return normalizeFatPPTDocument(document) || createDefaultDocument();
  });
  const [currentMode, setCurrentMode] = useState<FatPPTMode>(mode || "edit");
  const [innerSlideIndex, setInnerSlideIndex] = useState(
    defaultActiveSlideIndex,
  );
  const [selectedElementId, setSelectedElementId] = useState<string>();
  const [editingElementId, setEditingElementId] = useState<string>();
  const [showPresentToolbar, setShowPresentToolbar] = useState(false);
  const presentToolbarTimer = useRef<number>();
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (currentMode !== "present") {
      setShowPresentToolbar(false);
      return;
    }
    const onMouseMove = () => {
      setShowPresentToolbar(true);
      if (presentToolbarTimer.current) {
        window.clearTimeout(presentToolbarTimer.current);
      }
      presentToolbarTimer.current = window.setTimeout(() => {
        setShowPresentToolbar(false);
      }, 3000);
    };
    window.addEventListener("mousemove", onMouseMove);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      if (presentToolbarTimer.current) {
        window.clearTimeout(presentToolbarTimer.current);
      }
    };
  }, [currentMode]);

  useEffect(() => {
    const nextDoc =
      normalizeFatPPTDocument(document) || createDefaultDocument();
    setDocState(nextDoc);

    setSelectedElementId((prev) => {
      if (!prev) return prev;
      const exists = nextDoc.slides.some((s) =>
        s.elements.some((e) => e.id === prev),
      );
      return exists ? prev : undefined;
    });
    setEditingElementId((prev) => {
      if (!prev) return prev;
      const exists = nextDoc.slides.some((s) =>
        s.elements.some((e) => e.id === prev),
      );
      return exists ? prev : undefined;
    });
  }, [document]);

  useEffect(() => {
    if (mode) {
      setCurrentMode(mode);
    }
  }, [mode]);

  useEffect(() => {
    if (typeof activeSlideIndex === "number") {
      setInnerSlideIndex(activeSlideIndex);
    }
  }, [activeSlideIndex]);

  const currentSlideIndex = useMemo(() => {
    const rawIndex =
      typeof activeSlideIndex === "number" ? activeSlideIndex : innerSlideIndex;
    return clamp(rawIndex || 0, 0, Math.max(docState.slides.length - 1, 0));
  }, [activeSlideIndex, docState.slides.length, innerSlideIndex]);

  const currentSlide = useMemo(() => {
    return docState.slides[currentSlideIndex];
  }, [currentSlideIndex, docState.slides]);

  const selectedElement = useMemo(() => {
    return currentSlide?.elements.find((item) => item.id === selectedElementId);
  }, [currentSlide?.elements, selectedElementId]);

  const applyDocument = useCallback(
    (updater: (prev: FatPPTDocument) => FatPPTDocument) => {
      setDocState((prev) => {
        const next = updater(prev);
        onDocumentChange?.(next);
        return next;
      });
    },
    [onDocumentChange],
  );

  const setSlideIndex = useCallback(
    (nextIndex: number) => {
      const safeIndex = clamp(
        nextIndex,
        0,
        Math.max(docState.slides.length - 1, 0),
      );
      setInnerSlideIndex(safeIndex);
      setSelectedElementId(undefined);
      setEditingElementId(undefined);
      onActiveSlideChange?.(safeIndex);
    },
    [docState.slides.length, onActiveSlideChange],
  );

  const updateCurrentSlide = useCallback(
    (patch: Partial<FatPPTSlide>) => {
      applyDocument((prev) => {
        const slides = prev.slides.map((slide, index) => {
          if (index !== currentSlideIndex) {
            return slide;
          }
          return {
            ...slide,
            ...patch,
          };
        });
        return {
          ...prev,
          slides,
        };
      });
    },
    [applyDocument, currentSlideIndex],
  );

  const updateElement = useCallback(
    (elementId: string, patch: Partial<FatPPTElement>) => {
      applyDocument((prev) => {
        const slides = prev.slides.map((slide, index) => {
          if (index !== currentSlideIndex) {
            return slide;
          }
          const elements = slide.elements.map((element) => {
            if (element.id !== elementId) {
              return element;
            }
            return {
              ...element,
              ...patch,
              style: patch.style
                ? { ...element.style, ...patch.style }
                : element.style,
              animation: patch.animation
                ? { ...element.animation, ...patch.animation }
                : element.animation,
            };
          });
          return withSortedElements({
            ...slide,
            elements,
          });
        });
        return {
          ...prev,
          slides,
        };
      });
    },
    [applyDocument, currentSlideIndex],
  );

  const addElement = useCallback(
    (type: FatPPTElementType, patch?: Partial<FatPPTElement>) => {
      const baseElement = createDefaultElement(type, currentSlideIndex);
      const localizedNameMap: Record<FatPPTElementType, string> = {
        text: i18n.text("fatPpt.action.addText"),
        shape: i18n.text("fatPpt.action.addShape"),
        image: i18n.text("fatPpt.action.addImage"),
      };
      const nextElement = {
        ...baseElement,
        ...patch,
        name: patch?.name || localizedNameMap[type],
        text:
          type === "text"
            ? (patch?.text ?? i18n.text("fatPpt.placeholder.text"))
            : patch?.text,
        style: {
          ...baseElement.style,
          ...(patch?.style || {}),
        },
        animation: {
          ...baseElement.animation,
          ...(patch?.animation || {}),
        },
      };
      applyDocument((prev) => {
        const slides = prev.slides.map((slide, index) => {
          if (index !== currentSlideIndex) {
            return slide;
          }
          return withSortedElements({
            ...slide,
            elements: [
              ...slide.elements,
              {
                ...nextElement,
                zIndex:
                  slide.elements.reduce(
                    (max, item) => Math.max(max, item.zIndex),
                    0,
                  ) + 1,
              },
            ],
          });
        });
        return {
          ...prev,
          slides,
        };
      });
      setSelectedElementId(nextElement.id);
    },
    [applyDocument, currentSlideIndex, i18n],
  );

  const deleteElement = useCallback(
    (elementId: string) => {
      if (!elementId) {
        return;
      }
      applyDocument((prev) => {
        const slides = prev.slides.map((slide, index) => {
          if (index !== currentSlideIndex) {
            return slide;
          }
          return {
            ...slide,
            elements: slide.elements.filter((item) => item.id !== elementId),
          };
        });
        return {
          ...prev,
          slides,
        };
      });
      setSelectedElementId((prev) => (prev === elementId ? undefined : prev));
      setEditingElementId((prev) => (prev === elementId ? undefined : prev));
    },
    [applyDocument, currentSlideIndex],
  );

  const deleteSelectedElement = useCallback(() => {
    if (!selectedElementId) {
      return;
    }
    deleteElement(selectedElementId);
  }, [deleteElement, selectedElementId]);

  const addSlide = useCallback(() => {
    const nextSlide = {
      ...createDefaultSlide(docState.slides.length),
      title: `${i18n.text("fatPpt.slide.defaultTitle")} ${docState.slides.length + 1}`,
    };
    applyDocument((prev) => {
      return {
        ...prev,
        slides: [...prev.slides, nextSlide],
      };
    });
    setSlideIndex(docState.slides.length);
  }, [applyDocument, docState.slides.length, i18n, setSlideIndex]);

  const duplicateSlide = useCallback(
    (index: number) => {
      const target = docState.slides[index];
      if (!target) {
        return;
      }
      const nextSlide: FatPPTSlide = {
        ...target,
        id: createDefaultSlide(index).id,
        title: `${target.title} ${i18n.text("fatPpt.slide.duplicateSuffix")}`,
        elements: target.elements.map((element) => {
          const template = createDefaultElement(element.type, index);
          return {
            ...element,
            id: template.id,
          };
        }),
      };
      applyDocument((prev) => {
        const slides = [...prev.slides];
        slides.splice(index + 1, 0, nextSlide);
        return {
          ...prev,
          slides,
        };
      });
      setSlideIndex(index + 1);
    },
    [applyDocument, docState.slides, i18n, setSlideIndex],
  );

  const deleteSlide = useCallback(
    (index: number) => {
      if (docState.slides.length <= 1) {
        return;
      }
      applyDocument((prev) => {
        return {
          ...prev,
          slides: prev.slides.filter((_, slideIndex) => slideIndex !== index),
        };
      });
      setSlideIndex(index > 0 ? index - 1 : 0);
    },
    [applyDocument, docState.slides.length, setSlideIndex],
  );

  const handleModeChange = useCallback(
    (nextMode: FatPPTMode) => {
      setCurrentMode(nextMode);
      setEditingElementId(undefined);
      onModeChange?.(nextMode);
    },
    [onModeChange],
  );

  const handleImagePickerOpen = useCallback(() => {
    imageInputRef.current?.click();
  }, []);

  const handleImageFileChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const input = event.target;
      const file = input.files?.[0];
      input.value = "";
      if (!file) {
        return;
      }
      if (file.type && !file.type.startsWith("image/")) {
        message.warning(i18n.text("fatPpt.message.unsupportedImageType"));
        return;
      }
      try {
        const src = await readFileAsDataUrl(file);
        const imageSize = await readImageSize(src);
        const fittedSize = fitImageSize(imageSize.width, imageSize.height);
        addElement("image", {
          name:
            file.name.replace(/\.[^.]+$/, "") ||
            i18n.text("fatPpt.action.addImage"),
          alt: file.name,
          src,
          width: fittedSize.width,
          height: fittedSize.height,
        });
      } catch (error) {
        message.error(i18n.text("fatPpt.message.imageReadFailed"));
      }
    },
    [addElement, i18n],
  );

  useEffect(() => {
    if (currentMode !== "present") {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "ArrowRight" ||
        event.key === "PageDown" ||
        event.key === " "
      ) {
        event.preventDefault();
        setSlideIndex(currentSlideIndex + 1);
      }
      if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        setSlideIndex(currentSlideIndex - 1);
      }
      if (event.key === "Escape") {
        handleModeChange("edit");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [currentMode, currentSlideIndex, handleModeChange, setSlideIndex]);

  if (!currentSlide) {
    return (
      <div className={styles.emptyRoot}>
        <Empty description={i18n.text("common.data.empty")} />
      </div>
    );
  }

  return (
    <div
      className={classNames(styles.container, className, {
        [styles.presentMode]: currentMode === "present",
      })}
      style={{
        ...style,
        height,
      }}
    >
      <div className={styles.topArea}>
        <div className={styles.header}>
          <div className={styles.titleWrap}>
            <div className={styles.title}>
              {docState.title || i18n.text("block.name.ppt")}
            </div>
            <div className={styles.subtitle}>
              {i18n.text("fatPpt.subtitle")}
            </div>
          </div>
        </div>

        {currentMode !== "present" && (
          <>
            <div className={styles.toolbarContainer}>
              <FatPPTToolbar
                i18n={i18n}
                mode={currentMode}
                readonly={readonly}
                activeSlideIndex={currentSlideIndex}
                slideCount={docState.slides.length}
                onModeChange={handleModeChange}
                onAddText={() => addElement("text")}
                onAddShape={(shapeType) =>
                  addElement("shape", { shapeType: shapeType || "rectangle" })
                }
                onAddImage={handleImagePickerOpen}
                onPrev={() => setSlideIndex(currentSlideIndex - 1)}
                onNext={() => setSlideIndex(currentSlideIndex + 1)}
              />
            </div>
            {showProperties && currentMode === "edit" && (
              <div className={styles.propertiesRibbon}>
                <FatPPTPropertyPanel
                  i18n={i18n}
                  slide={currentSlide}
                  element={selectedElement}
                  readonly={readonly}
                  onUpdateSlide={updateCurrentSlide}
                  onUpdateElement={(patch) => {
                    if (!selectedElementId) {
                      return;
                    }
                    updateElement(selectedElementId, patch);
                  }}
                  onDeleteElement={deleteSelectedElement}
                />
              </div>
            )}
          </>
        )}
      </div>

      <div className={styles.content}>
        {currentMode === "present" && (
          <div
            className={classNames(styles.presentToolbar, {
              [styles.presentToolbarVisible]: showPresentToolbar,
            })}
          >
            <Space size={8}>
              <Button
                type="text"
                icon={<LeftOutlined />}
                onClick={() => setSlideIndex(currentSlideIndex - 1)}
                disabled={currentSlideIndex <= 0}
              />
              <span className={styles.presentSlideCount}>
                {currentSlideIndex + 1} / {docState.slides.length}
              </span>
              <Button
                type="text"
                icon={<RightOutlined />}
                onClick={() => setSlideIndex(currentSlideIndex + 1)}
                disabled={currentSlideIndex >= docState.slides.length - 1}
              />
              <div className={styles.presentToolbarDivider} />
              <Tooltip title={i18n.text("fatPpt.mode.edit")}>
                <Button
                  type="text"
                  icon={<FullscreenExitOutlined />}
                  onClick={() => handleModeChange("edit")}
                />
              </Tooltip>
            </Space>
          </div>
        )}

        {currentMode === "present" && (
          <div className={styles.presentProgress}>
            <div
              className={styles.presentProgressBar}
              style={{
                width: `${((currentSlideIndex + 1) / docState.slides.length) * 100}%`,
              }}
            />
          </div>
        )}

        {showSidebar && currentMode === "edit" && (
          <div className={styles.sidebar}>
            <FatPPTSlideList
              i18n={i18n}
              slides={docState.slides}
              activeIndex={currentSlideIndex}
              readonly={readonly}
              onSelect={setSlideIndex}
              onAdd={addSlide}
              onDuplicate={duplicateSlide}
              onDelete={deleteSlide}
            />
          </div>
        )}

        <div className={styles.stageWrap}>
          <FatPPTStage
            i18n={i18n}
            slide={currentSlide}
            mode={currentMode}
            readonly={readonly}
            selectedElementId={selectedElementId}
            editingElementId={editingElementId}
            onSelectElement={(elementId) => {
              if (editingElementId && editingElementId !== elementId) {
                setEditingElementId(undefined);
              }
              setSelectedElementId(elementId);
            }}
            onUpdateElement={updateElement}
            onAddElement={addElement}
            onDeleteElement={deleteElement}
            onStartTextEditing={(elementId) => {
              setSelectedElementId(elementId);
              setEditingElementId(elementId);
            }}
            onEndTextEditing={() => {
              setEditingElementId(undefined);
            }}
          />
        </div>
      </div>
      <input
        ref={imageInputRef}
        type="file"
        accept={IMAGE_PICKER_ACCEPT}
        style={{ display: "none" }}
        onChange={(event) => {
          void handleImageFileChange(event);
        }}
      />
    </div>
  );
};

export default FatPPT;
