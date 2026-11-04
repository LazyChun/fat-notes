import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import classNames from "classnames";
import styles from "./Word.less";
import { BlockFrame } from "../";
import { ChartEmpty } from "components";
import { message } from "antd";
import {
  OfficeExportCancelled,
  OfficeExportError,
  officeExportFileName,
  registerOfficeExporter,
  saveOfficePayload,
} from "@/utils/officeExport";
import {
  LocaleType,
  mergeLocales,
  ThemeService,
  Univer,
  UniverInstanceType,
  type DocumentDataModel,
  type IDocumentData,
} from "@univerjs/core";
import { defaultTheme } from "@univerjs/themes";
import { UniverDocsPlugin } from "@univerjs/docs";
import { UniverDocsUIPlugin } from "@univerjs/docs-ui";
// @ts-ignore
import { UniverDocsCorePreset } from "@univerjs/preset-docs-core";
import { UniverRenderEnginePlugin } from "@univerjs/engine-render";
import { UniverUIPlugin } from "@univerjs/ui";
// @ts-ignore
import zhCN from "@univerjs/ui/locale/zh-CN";
// @ts-ignore
import enUS from "@univerjs/ui/locale/en-US";
// @ts-ignore
import zhCNDocsUI from "@univerjs/docs-ui/locale/zh-CN";
// @ts-ignore
import enUSDocsUI from "@univerjs/docs-ui/locale/en-US";
// @ts-ignore
import zhCNPresetDocs from "@univerjs/preset-docs-core/locales/zh-CN";
// @ts-ignore
import enUSPresetDocs from "@univerjs/preset-docs-core/locales/en-US";
import "@univerjs/design/lib/index.css";
import "@univerjs/ui/lib/index.css";
import "@univerjs/docs-ui/lib/index.css";
import "@univerjs/preset-docs-core/lib/index.css";

interface WordProps {
  item: Block.Item;
  inConfig?: boolean;
}

interface WordFileResp {
  base64: string;
  fileName?: string;
  filePath?: string;
}

const getDocumentName = (filePath?: string) => {
  return (
    String(filePath || "")
      .split(/[\\/]/)
      .pop() || "Document"
  );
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

const isJsonDocumentPath = (filePath?: string) => {
  return String(filePath || "")
    .trim()
    .toLowerCase()
    .endsWith(".json");
};

const getDocumentSignature = (
  data?: Partial<IDocumentData> | IDocumentData,
) => {
  return JSON.stringify(data || {});
};

const createDefaultDocumentData = (
  widgetId: string,
  documentName: string,
): Partial<IDocumentData> => {
  return {
    id: `word_${widgetId}`,
    title: documentName,
    locale: LocaleType.ZH_CN,
    documentStyle: {},
    body: {
      dataStream: "\r\n",
      textRuns: [],
      paragraphs: [
        {
          startIndex: 0,
        },
      ],
      sectionBreaks: [
        {
          startIndex: 1,
        },
      ],
    },
  };
};

const toDocumentDataFromText = (
  widgetId: string,
  documentName: string,
  text: string,
) => {
  const normalized = String(text || "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  const dataStream = normalized
    ? `${normalized.replace(/\n/g, "\r")}\r\n`
    : "\r\n";

  const paragraphs = [];
  for (let i = 0; i < dataStream.length; i++) {
    if (dataStream[i] === "\r") {
      paragraphs.push({ startIndex: i });
    }
  }

  return {
    id: `word_${widgetId}`,
    title: documentName,
    locale: LocaleType.ZH_CN,
    documentStyle: {},
    body: {
      dataStream,
      textRuns: [],
      paragraphs,
      sectionBreaks: [
        {
          startIndex: dataStream.length - 1,
        },
      ],
    },
  } as Partial<IDocumentData>;
};

const normalizeDocumentData = (
  widgetId: string,
  documentName: string,
  data?: Partial<IDocumentData> | IDocumentData,
) => {
  const defaultData = createDefaultDocumentData(widgetId, documentName);
  const source =
    data && typeof data === "object"
      ? (data as Partial<IDocumentData>)
      : defaultData;
  const sourceBody =
    source.body && typeof source.body === "object"
      ? source.body
      : defaultData.body;
  const dataStream =
    typeof sourceBody?.dataStream === "string" && sourceBody.dataStream
      ? sourceBody.dataStream
      : "\r\n";
  return {
    ...defaultData,
    ...source,
    id:
      typeof source.id === "string" && source.id
        ? source.id
        : String(defaultData.id),
    title:
      typeof source.title === "string" && source.title
        ? source.title
        : documentName,
    documentStyle:
      source.documentStyle && typeof source.documentStyle === "object"
        ? source.documentStyle
        : {},
    body: {
      ...defaultData.body,
      ...sourceBody,
      dataStream,
    },
  } as Partial<IDocumentData>;
};

const isTargetInsideDocument = (
  target: EventTarget | null,
  wrapper: HTMLDivElement | null,
  popupRootId: string,
) => {
  if (!wrapper || !(target instanceof Node)) {
    return false;
  }
  if (wrapper.contains(target)) {
    return true;
  }
  const popupRoot = document.getElementById(popupRootId);
  return !!popupRoot?.contains(target);
};

const Word = (props: WordProps) => {
  const { item, inConfig } = props;
  const wordConf = item.options?.word;
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const univerRef = useRef<Univer | null>(null);
  const themeServiceRef = useRef<ThemeService | null>(null);
  const documentRef = useRef<DocumentDataModel | null>(null);
  const lastSavedSignatureRef = useRef("");
  const savingSignatureRef = useRef("");
  const blurSaveTimerRef = useRef<number | null>(null);
  const isDocumentFocusedRef = useRef(false);
  const exportOfficeRef = useRef<() => Promise<string>>(async () => "");
  const popupRootId = useMemo(
    () => `univer-popup-portal-${item.id}`,
    [item.id],
  );
  const documentName = useMemo(() => {
    return getDocumentName(wordConf?.filePath);
  }, [wordConf?.filePath]);
  const isDarkMode = !!wordConf?.darkMode;
  const [documentData, setDocumentData] = useState<Partial<IDocumentData>>(() =>
    createDefaultDocumentData(item.id, documentName),
  );
  const [isDocumentReady, setIsDocumentReady] = useState(false);

  const setLoadedDocumentData = useCallback(
    (nextDocumentData: Partial<IDocumentData>) => {
      const normalized = normalizeDocumentData(
        item.id,
        documentName,
        nextDocumentData,
      );
      const nextSignature = getDocumentSignature(normalized);
      lastSavedSignatureRef.current = nextSignature;
      savingSignatureRef.current = "";
      setDocumentData((prev) => {
        const prevSignature = getDocumentSignature(prev);
        if (prevSignature && prevSignature === nextSignature) {
          return prev;
        }
        return normalized;
      });
    },
    [documentName, item.id],
  );

  const saveDocumentToSource = useCallback(async () => {
    const filePath = String(wordConf?.filePath || "").trim();
    if (!filePath) {
      return false;
    }
    const documentModel = documentRef.current;
    if (!documentModel) {
      return false;
    }
    const activeElement = document.activeElement;
    if (
      activeElement instanceof HTMLElement &&
      isTargetInsideDocument(activeElement, wrapperRef.current, popupRootId)
    ) {
      activeElement.blur();
    }
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, 0);
    });
    const snapshot = documentModel.getSnapshot();
    const nextSignature = getDocumentSignature(snapshot);
    if (
      !nextSignature ||
      nextSignature === lastSavedSignatureRef.current ||
      nextSignature === savingSignatureRef.current
    ) {
      return false;
    }
    const text = JSON.stringify(snapshot);
    const fileBytes = new TextEncoder().encode(text);
    savingSignatureRef.current = nextSignature;
    try {
      const resp = await $.post<WordFileResp>("app/block/saveExcelFile", {
        filePath,
        base64: toBase64(fileBytes),
      });
      if (resp.isOk) {
        lastSavedSignatureRef.current = nextSignature;
        return true;
      }
      message.error(resp.message || "保存失败");
    } catch (error) {
      console.error("保存Word文件失败", error);
      message.error("保存失败");
    } finally {
      if (savingSignatureRef.current === nextSignature) {
        savingSignatureRef.current = "";
      }
    }
    return false;
  }, [popupRootId, wordConf?.filePath]);

  const scheduleSaveDocumentToSource = useCallback(() => {
    if (blurSaveTimerRef.current) {
      window.clearTimeout(blurSaveTimerRef.current);
    }
    blurSaveTimerRef.current = window.setTimeout(() => {
      blurSaveTimerRef.current = null;
      void saveDocumentToSource();
    }, 0);
  }, [saveDocumentToSource]);

  useEffect(() => {
    let isDisposed = false;
    const loadDocumentData = async () => {
      const filePath = String(wordConf?.filePath || "").trim();
      if (filePath) {
        try {
          const resp = await $.post<WordFileResp>("app/block/readExcelFile", {
            filePath,
          });
          const base64 = String(resp.data?.base64 || "");
          if (resp.isOk && base64) {
            const bytes = toUint8Array(base64);
            if (!isJsonDocumentPath(filePath) && isLikelyBinary(bytes)) {
              if (!isDisposed) {
                setLoadedDocumentData(
                  createDefaultDocumentData(item.id, documentName),
                );
              }
              message.warning("暂不支持直接导入二进制Word文件，已创建空白文档");
              return;
            }

            // 兜底文本：如果不合法或不是预期的格式
            let parsed: Partial<IDocumentData> | null = null;
            const text = new TextDecoder().decode(bytes);
            if (isJsonDocumentPath(filePath)) {
              try {
                parsed = JSON.parse(text) as Partial<IDocumentData>;
              } catch (e) {}
            } else {
              try {
                parsed = JSON.parse(text) as Partial<IDocumentData>;
              } catch (error) {
                parsed = toDocumentDataFromText(item.id, documentName, text);
              }
            }

            if (!parsed || typeof parsed !== "object" || !parsed.body) {
              parsed = createDefaultDocumentData(item.id, documentName);
            }

            if (!isDisposed) {
              setLoadedDocumentData(parsed);
            }
            return;
          }
        } catch (error) {
          console.error("读取Word文件失败", error);
        }
      }
      const content = String(wordConf?.content || "").trim();
      if (content) {
        try {
          const jsonData = JSON.parse(content) as Partial<IDocumentData>;
          if (!isDisposed) {
            setLoadedDocumentData(jsonData);
          }
          return;
        } catch (error) {}
      }
      if (!isDisposed) {
        setLoadedDocumentData(createDefaultDocumentData(item.id, documentName));
      }
    };
    loadDocumentData();
    return () => {
      isDisposed = true;
    };
  }, [
    documentName,
    item.id,
    setLoadedDocumentData,
    wordConf?.content,
    wordConf?.filePath,
  ]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      if (isTargetInsideDocument(event.target, wrapper, popupRootId)) {
        isDocumentFocusedRef.current = true;
        return;
      }
      if (!isDocumentFocusedRef.current) {
        return;
      }
      isDocumentFocusedRef.current = false;
      scheduleSaveDocumentToSource();
    };
    const handleFocusIn = (event: FocusEvent) => {
      if (isTargetInsideDocument(event.target, wrapper, popupRootId)) {
        isDocumentFocusedRef.current = true;
        return;
      }
      if (!isDocumentFocusedRef.current) {
        return;
      }
      isDocumentFocusedRef.current = false;
      scheduleSaveDocumentToSource();
    };
    const handleWindowBlur = () => {
      if (!isDocumentFocusedRef.current) {
        return;
      }
      isDocumentFocusedRef.current = false;
      scheduleSaveDocumentToSource();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== "s"
      ) {
        return;
      }
      if (!String(wordConf?.filePath || "").trim()) {
        return;
      }
      const hasDocumentFocus =
        isDocumentFocusedRef.current ||
        isTargetInsideDocument(document.activeElement, wrapper, popupRootId);
      if (!hasDocumentFocus) {
        return;
      }
      isDocumentFocusedRef.current = true;
      event.preventDefault();
      event.stopPropagation();
      void saveDocumentToSource();
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("focusin", handleFocusIn, true);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("focusin", handleFocusIn, true);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [
    popupRootId,
    saveDocumentToSource,
    scheduleSaveDocumentToSource,
    wordConf?.filePath,
  ]);

  useEffect(() => {
    return () => {
      if (blurSaveTimerRef.current) {
        window.clearTimeout(blurSaveTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const themeService = themeServiceRef.current;
    if (!themeService) {
      return;
    }
    themeService.setDarkMode(isDarkMode);
  }, [isDarkMode]);

  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) {
      return;
    }
    setIsDocumentReady(false);
    const container = document.createElement("div");
    container.className = styles.docContainer;
    wrapper.appendChild(container);

    const univer = new Univer({
      theme: defaultTheme,
      darkMode: isDarkMode,
      locale: LocaleType.ZH_CN,
      locales: {
        [LocaleType.ZH_CN]: mergeLocales(zhCN, zhCNDocsUI, zhCNPresetDocs),
        [LocaleType.EN_US]: mergeLocales(enUS, enUSDocsUI, enUSPresetDocs),
      },
    });
    univerRef.current = univer;
    const themeService = univer.__getInjector().get(ThemeService);
    themeService.setDarkMode(isDarkMode);
    themeServiceRef.current = themeService;

    const corePreset = UniverDocsCorePreset({
      container,
      header: true,
      toolbar: true,
      footer: true,
      disableAutoFocus: true,
      popupRootId,
      hasScroll: false,
    });
    corePreset.plugins.forEach((plugin: any) => {
      if (Array.isArray(plugin)) {
        univer.registerPlugin(plugin[0], plugin[1]);
      } else {
        univer.registerPlugin(plugin);
      }
    });

    const safeDocumentData = normalizeDocumentData(
      item.id,
      documentName,
      documentData,
    );
    let documentModel: DocumentDataModel;
    try {
      documentModel = univer.createUnit<
        Partial<IDocumentData>,
        DocumentDataModel
      >(UniverInstanceType.UNIVER_DOC, safeDocumentData);
    } catch (error) {
      const fallbackDocumentData = createDefaultDocumentData(
        item.id,
        documentName,
      );
      documentModel = univer.createUnit<
        Partial<IDocumentData>,
        DocumentDataModel
      >(UniverInstanceType.UNIVER_DOC, fallbackDocumentData);
      setLoadedDocumentData(fallbackDocumentData);
      message.warning("文档内容格式不受支持，已回退为空白文档");
    }
    documentRef.current = documentModel;
    setIsDocumentReady(true);

    return () => {
      setIsDocumentReady(false);
      isDocumentFocusedRef.current = false;
      documentRef.current = null;
      themeServiceRef.current = null;
      if (univerRef.current) {
        const current = univerRef.current;
        univerRef.current = null;
        try {
          current.dispose();
        } catch (error) {
          console.error("Univer dispose error", error);
        }
        if (wrapper.contains(container)) {
          wrapper.removeChild(container);
        }
      } else if (wrapper.contains(container)) {
        wrapper.removeChild(container);
      }
    };
  }, [
    documentData,
    documentName,
    isDarkMode,
    item.id,
    popupRootId,
    setLoadedDocumentData,
  ]);

  exportOfficeRef.current = async () => {
    const activeElement = document.activeElement;
    if (
      activeElement instanceof HTMLElement &&
      isTargetInsideDocument(activeElement, wrapperRef.current, popupRootId)
    ) {
      activeElement.blur();
    }
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, 0);
    });
    const snapshot = documentRef.current?.getSnapshot?.() || documentData;
    try {
      const text = JSON.stringify(snapshot);
      if (!text || text === "{}") {
        throw new OfficeExportError("empty");
      }
      return await saveOfficePayload({
        filename: officeExportFileName(
          item.title || item.defaultTitle,
          wordConf?.filePath,
          "Word",
          "docx",
        ),
        format: "docx",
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
      console.error("导出Word失败", error);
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
      <div className={classNames(styles.container)}>
        <ChartEmpty empty={false} loading={false}>
          <div
            ref={wrapperRef}
            style={{
              width: "100%",
              height: "100%",
              position: "relative",
              visibility: isDocumentReady ? "visible" : "hidden",
            }}
          />
        </ChartEmpty>
      </div>
    </BlockFrame>
  );
};

export default Word;
