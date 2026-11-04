import React, { useCallback, useEffect, useRef, useState } from "react";
import classNames from "classnames";
import { message } from "antd";
import {
  OfficeExportCancelled,
  OfficeExportError,
  officeExportFileName,
  registerOfficeExporter,
  saveOfficePayload,
} from "@/utils/officeExport";
import { ChartEmpty, FatPPT } from "components";
import { useI18n } from "hooks";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { useAppDispatch } from "reducers/store";
import { BlockFrame } from "../";
import {
  createDefaultDocument,
  createDefaultElement,
  createDefaultSlide,
  normalizeFatPPTDocument,
} from "../../common/FatPPT/FatPPT.utils";
import { FatPPTDocument } from "../../common/FatPPT/FatPPT.types";
import styles from "./Ppt.less";

interface PptProps {
  item: Block.Item;
  inConfig?: boolean;
}

interface PptFileResp {
  base64: string;
  fileName?: string;
  filePath?: string;
}

const SUPPORTED_PPT_FILE_EXTENSIONS = ["json", "fatppt", "pptl", "pptx"];

const getFileExtension = (filePath?: string) => {
  const fileName = getFileName(filePath) || "";
  return fileName.split(".").pop()?.toLowerCase() || "";
};

const isSupportedPptFilePath = (filePath?: string) => {
  const fileExt = getFileExtension(filePath);
  if (!fileExt) {
    return true;
  }
  return SUPPORTED_PPT_FILE_EXTENSIONS.includes(fileExt);
};

const isImportedPptxFilePath = (filePath?: string) => {
  return getFileExtension(filePath) === "pptx";
};

const toUint8Array = (base64: string) => {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const toBase64 = (bytes: Uint8Array) => {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...Array.from(chunk));
  }
  return window.btoa(binary);
};

const isLikelyBinary = (bytes: Uint8Array) => {
  if (bytes.length >= 4) {
    const isZip =
      bytes[0] === 0x50 &&
      bytes[1] === 0x4b &&
      bytes[2] === 0x03 &&
      bytes[3] === 0x04;
    if (isZip) {
      return true;
    }
  }
  const sampleSize = Math.min(bytes.length, 1024);
  if (!sampleSize) {
    return false;
  }
  let controlCount = 0;
  for (let i = 0; i < sampleSize; i += 1) {
    const code = bytes[i];
    const isControl =
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31);
    if (isControl) {
      controlCount += 1;
    }
  }
  return controlCount / sampleSize > 0.1;
};

const splitSlidevSlides = (content: string) => {
  const normalized = String(content || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  const lines = normalized.split("\n");
  let index = 0;
  if (lines[0]?.trim() === "---") {
    for (let i = 1; i < lines.length; i += 1) {
      if (lines[i].trim() === "---") {
        index = i + 1;
        break;
      }
    }
  }
  const body = lines.slice(index).join("\n");
  const rawSlides = body
    .split(/\n---+\n/g)
    .map((part) => part.trim())
    .filter((part) => !!part);
  if (!rawSlides.length) {
    return ["# Slide"];
  }
  return rawSlides;
};

const getFileName = (filePath?: string) => {
  return String(filePath || "")
    .split(/[\\/]/)
    .pop();
};

const getFileTitle = (filePath?: string) => {
  const fileName = getFileName(filePath) || "FatPPT";
  return fileName.replace(/\.[^.]+$/, "") || "FatPPT";
};

const serializeDocument = (document: FatPPTDocument) => {
  return JSON.stringify(document, null, 2);
};

const createInitialDocument = (filePath?: string) => {
  const baseDocument = createDefaultDocument();
  return {
    ...baseDocument,
    title: getFileTitle(filePath),
  };
};

const createLegacySlideElements = (slideText: string, slideIndex: number) => {
  const normalized = String(slideText || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .trim();
  const lines = normalized.split("\n");
  const firstMeaningfulLine =
    lines.find((line) => !!line.trim()) || `Slide ${slideIndex + 1}`;
  const headingMatch = firstMeaningfulLine.match(/^#{1,6}\s+(.+)$/);
  const title = headingMatch?.[1]?.trim() || firstMeaningfulLine.trim();
  const textTemplate = createDefaultElement("text", slideIndex);
  const bodyText = lines
    .filter((line, index) => {
      if (!headingMatch) {
        return true;
      }
      return (
        line !== firstMeaningfulLine ||
        index !== lines.indexOf(firstMeaningfulLine)
      );
    })
    .join("\n")
    .trim();
  const titleElement = {
    ...textTemplate,
    name: title,
    x: 72,
    y: 72,
    width: 820,
    height: 88,
    text: title,
    style: {
      ...textTemplate.style,
      fontSize: 34,
      fontWeight: 700,
      color: "#0f172a",
    },
  };
  if (!bodyText) {
    return [titleElement];
  }
  return [
    titleElement,
    {
      ...createDefaultElement("text", slideIndex),
      name: `${title} Body`,
      x: 72,
      y: 192,
      width: 820,
      height: 360,
      text: bodyText,
      style: {
        ...textTemplate.style,
        fontSize: 22,
        fontWeight: 400,
        lineHeight: 1.7,
        color: "#334155",
      },
    },
  ];
};

const convertLegacySlidevToFatPPT = (
  content: string,
  filePath?: string,
): FatPPTDocument => {
  const baseDocument = createInitialDocument(filePath);
  const slides = splitSlidevSlides(content).map((slideText, index) => {
    const elements = createLegacySlideElements(slideText, index);
    const firstElementText = elements[0]?.text || `Slide ${index + 1}`;
    return {
      ...createDefaultSlide(index),
      title: firstElementText,
      elements,
    };
  });
  return {
    ...baseDocument,
    slides,
  };
};

const parseStoredDocument = (
  value?: string,
  filePath?: string,
): FatPPTDocument => {
  const rawValue = String(value || "").trim();
  if (!rawValue) {
    return createInitialDocument(filePath);
  }
  try {
    const parsed = JSON.parse(rawValue) as Record<string, unknown>;
    const nextDocument = normalizeFatPPTDocument(parsed);
    if (!nextDocument.title) {
      return {
        ...nextDocument,
        title: getFileTitle(filePath),
      };
    }
    return nextDocument;
  } catch (error) {
    return convertLegacySlidevToFatPPT(rawValue, filePath);
  }
};

const Ppt = (props: PptProps) => {
  const { item, inConfig } = props;
  const i18n = useI18n();
  const i18nText = i18n.text;
  const dispatch = useAppDispatch();
  const pptConf = item.options?.ppt;
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const lastSavedSignatureRef = useRef("");
  const savingSignatureRef = useRef("");
  const saveTimerRef = useRef<number | null>(null);
  const isFocusedRef = useRef(false);
  const exportOfficeRef = useRef<() => Promise<string>>(async () => "");
  const [documentValue, setDocumentValue] = useState<FatPPTDocument>(() => {
    return createInitialDocument(pptConf?.filePath);
  });
  const [currentSlide, setCurrentSlide] = useState(0);
  const isDarkMode = !!pptConf?.darkMode;
  const hasFilePath = !!String(pptConf?.filePath || "").trim();

  useEffect(() => {
    setCurrentSlide((prev) => {
      return Math.min(
        Math.max(prev, 0),
        Math.max(documentValue.slides.length - 1, 0),
      );
    });
  }, [documentValue.slides.length]);

  const saveDocument = useCallback(async () => {
    const nextSignature = serializeDocument(documentValue);
    if (
      !nextSignature ||
      nextSignature === lastSavedSignatureRef.current ||
      nextSignature === savingSignatureRef.current
    ) {
      return false;
    }
    const filePath = String(pptConf?.filePath || "").trim();
    if (!filePath) {
      dispatch(
        onUpdateBlock({
          ...item,
          properties: {
            ...item.options,
            ppt: {
              ...pptConf,
              content: nextSignature,
              storageType: "localJson",
              fileType: "json",
            },
          },
        }),
      );
      lastSavedSignatureRef.current = nextSignature;
      return true;
    }
    savingSignatureRef.current = nextSignature;
    try {
      const fileBytes = new TextEncoder().encode(nextSignature);
      const resp = await $.post<PptFileResp>("app/block/saveExcelFile", {
        filePath,
        base64: toBase64(fileBytes),
      });
      if (resp.isOk) {
        lastSavedSignatureRef.current = nextSignature;
        return true;
      }
      message.error(resp.message || i18nText("block.ppt.message.saveFailed"));
    } catch (error) {
      message.error(i18nText("block.ppt.message.saveFailed"));
    } finally {
      if (savingSignatureRef.current === nextSignature) {
        savingSignatureRef.current = "";
      }
    }
    return false;
  }, [dispatch, documentValue, i18nText, item, pptConf, pptConf?.filePath]);

  const scheduleSave = useCallback(
    (delay = 0) => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void saveDocument();
      }, delay);
    },
    [saveDocument],
  );

  useEffect(() => {
    if (hasFilePath) {
      return;
    }
    scheduleSave(300);
  }, [documentValue, hasFilePath, scheduleSave]);

  useEffect(() => {
    let isDisposed = false;
    const load = async () => {
      const filePath = String(pptConf?.filePath || "").trim();
      if (filePath) {
        if (!isSupportedPptFilePath(filePath)) {
          if (!isDisposed) {
            const nextDocument = parseStoredDocument(
              pptConf?.content,
              filePath,
            );
            setDocumentValue(nextDocument);
            lastSavedSignatureRef.current = serializeDocument(nextDocument);
          }
          message.warning(i18nText("block.ppt.message.unsupportedFileType"));
          return;
        }
        try {
          const resp = await $.post<PptFileResp>("app/block/readExcelFile", {
            filePath,
          });
          const base64 = String(resp.data?.base64 || "");
          if (resp.isOk && base64) {
            const bytes = toUint8Array(base64);
            if (!isImportedPptxFilePath(filePath) && isLikelyBinary(bytes)) {
              if (!isDisposed) {
                const nextDocument = createInitialDocument(filePath);
                setDocumentValue(nextDocument);
                lastSavedSignatureRef.current = serializeDocument(nextDocument);
              }
              message.warning(
                i18nText("block.ppt.message.binaryNotSupported"),
              );
              return;
            }
            const text = new TextDecoder().decode(bytes);
            if (!isDisposed) {
              const nextDocument = parseStoredDocument(text, filePath);
              setDocumentValue(nextDocument);
              lastSavedSignatureRef.current = serializeDocument(nextDocument);
            }
            return;
          } else if (!resp.isOk) {
            message.error(resp.message || "Read file failed");
          }
        } catch (error) {}
      }
      const nextDocument = parseStoredDocument(pptConf?.content, filePath);
      if (!isDisposed) {
        setDocumentValue(nextDocument);
        lastSavedSignatureRef.current = serializeDocument(nextDocument);
      }
    };
    void load();
    return () => {
      isDisposed = true;
    };
  }, [i18nText, pptConf?.content, pptConf?.filePath]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && wrapper.contains(target)) {
        isFocusedRef.current = true;
        return;
      }
      if (!isFocusedRef.current) {
        return;
      }
      isFocusedRef.current = false;
      scheduleSave();
    };
    const handleWindowBlur = () => {
      if (!isFocusedRef.current) {
        return;
      }
      isFocusedRef.current = false;
      scheduleSave();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== "s"
      ) {
        return;
      }
      if (!String(pptConf?.filePath || "").trim()) {
        return;
      }
      if (!isFocusedRef.current) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      void saveDocument();
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [pptConf?.filePath, saveDocument, scheduleSave]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  exportOfficeRef.current = async () => {
    const text = serializeDocument(documentValue);
    if (!text || text === "{}") {
      throw new OfficeExportError("empty");
    }
    try {
      return await saveOfficePayload({
        filename: officeExportFileName(
          item.title || item.defaultTitle,
          pptConf?.filePath,
          "PPT",
          "pptx",
        ),
        format: "pptx",
        text,
        encoding: "json",
      });
    } catch (error) {
      if (
        error instanceof OfficeExportError ||
        error instanceof OfficeExportCancelled
      ) {
        throw error;
      }
      console.error("导出PPT失败", error);
      throw new OfficeExportError("failed");
    }
  };

  useEffect(() => {
    return registerOfficeExporter(
      item.id,
      () => exportOfficeRef.current(),
      inConfig,
    );
  }, [inConfig, item.id]);

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div
        ref={wrapperRef}
        className={classNames(styles.container, {
          [styles.dark]: isDarkMode,
        })}
      >
        <ChartEmpty empty={false} loading={false}>
          <FatPPT
            className={classNames(styles.pptCanvas, {
              [styles.pptCanvasDark]: isDarkMode,
            })}
            height="100%"
            document={documentValue}
            activeSlideIndex={currentSlide}
            onActiveSlideChange={setCurrentSlide}
            onDocumentChange={setDocumentValue}
          />
        </ChartEmpty>
      </div>
    </BlockFrame>
  );
};

export default Ppt;
