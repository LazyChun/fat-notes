import React, { useCallback, useEffect, useRef, useState } from "react";
import classNames from "classnames";
import styles from "./Pdf.less";
import { BlockFrame } from "../";
import { ChartEmpty } from "components";
// @ts-ignore
import EmbedPDF from "@embedpdf/snippet";
import { message } from "antd";
import {
  OfficeExportError,
  officeExportFileName,
  registerOfficeExporter,
  saveOfficePayload,
} from "@/utils/officeExport";

interface PdfProps {
  item: Block.Item;
  inConfig?: boolean;
}

interface PdfFileResp {
  base64: string;
  fileName?: string;
  filePath?: string;
}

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

const PdfWidget = (props: PdfProps) => {
  const { item, inConfig } = props;
  const pdfConf = item.options?.pdf;
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const embedViewerRef = useRef<any>(null);
  const [isPdfReady, setIsPdfReady] = useState(false);
  const blobUrlRef = useRef<string>("");
  const isFocusedRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const exportOfficeRef = useRef<() => Promise<string>>(async () => "");

  const saveDocument = useCallback(async () => {
    const filePath = String(pdfConf?.filePath || "").trim();
    if (!filePath || !embedViewerRef.current) return false;

    try {
      const registry = await embedViewerRef.current.registry;
      const documentManager = registry
        .getCapabilityProvider("document-manager")
        ?.provides();
      const exportPlugin = registry.getCapabilityProvider("export")?.provides();

      if (documentManager && exportPlugin) {
        const documentId = documentManager.getActiveDocumentId();
        if (documentId) {
          const task = exportPlugin.forDocument(documentId).saveAsCopy();
          const buffer = await task.toPromise();
          const bytes = new Uint8Array(buffer);

          const resp = await $.post<PdfFileResp>("app/block/saveExcelFile", {
            filePath,
            base64: toBase64(bytes),
          });

          if (resp.isOk) {
            return true;
          }
          message.error(resp.message || "Save PDF failed");
        }
      }
    } catch (error) {
      console.error("Failed to save PDF", error);
      message.error("Save PDF failed");
    }
    return false;
  }, [pdfConf?.filePath]);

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
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && wrapper.contains(target)) {
        isFocusedRef.current = true;
        return;
      }
      if (!isFocusedRef.current) return;
      isFocusedRef.current = false;
      scheduleSave();
    };

    const handleWindowBlur = () => {
      if (!isFocusedRef.current) return;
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
      if (!String(pdfConf?.filePath || "").trim() || !isFocusedRef.current) {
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
  }, [pdfConf?.filePath, saveDocument, scheduleSave]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let isDisposed = false;

    const loadPdfData = async () => {
      const filePath = String(pdfConf?.filePath || "").trim();
      if (filePath) {
        try {
          const resp = await $.post<PdfFileResp>("app/block/readExcelFile", {
            filePath,
          });
          const base64 = String(resp.data?.base64 || "");
          if (resp.isOk && base64) {
            if (isDisposed) return;
            const bytes = toUint8Array(base64);
            const blob = new Blob([bytes], { type: "application/pdf" });
            if (blobUrlRef.current) {
              URL.revokeObjectURL(blobUrlRef.current);
            }
            const url = URL.createObjectURL(blob);
            blobUrlRef.current = url;

            if (wrapperRef.current) {
              if (embedViewerRef.current) {
                try {
                  // if there's a destroy method
                  if (embedViewerRef.current.destroy) {
                    embedViewerRef.current.destroy();
                  }
                } catch (e) {}
                wrapperRef.current.innerHTML = "";
              }
              try {
                embedViewerRef.current = EmbedPDF.init({
                  type: "container",
                  target: wrapperRef.current,
                  src: url,
                });
                setIsPdfReady(true);
              } catch (e) {
                console.error("EmbedPDF init error", e);
              }
            }
          }
        } catch (error) {
          console.error("Failed to load PDF file", error);
        }
      } else {
        if (wrapperRef.current) {
          wrapperRef.current.innerHTML = "";
        }
        setIsPdfReady(false);
      }
    };

    loadPdfData();

    return () => {
      isDisposed = true;
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = "";
      }
    };
  }, [pdfConf?.filePath]);

  exportOfficeRef.current = async () => {
    let bytes: Uint8Array | null = null;
    const viewer = embedViewerRef.current;
    if (viewer) {
      try {
        const registry = await viewer.registry;
        const documentManager = registry
          .getCapabilityProvider("document-manager")
          ?.provides();
        const exportPlugin = registry
          .getCapabilityProvider("export")
          ?.provides();
        const documentId = documentManager?.getActiveDocumentId?.();
        if (documentId && exportPlugin) {
          const task = exportPlugin.forDocument(documentId).saveAsCopy();
          const buffer = await task.toPromise();
          bytes = new Uint8Array(buffer);
        }
      } catch (error) {
        console.error("导出PDF失败", error);
      }
    }
    if (!bytes?.length) {
      const filePath = String(pdfConf?.filePath || "").trim();
      if (!filePath) {
        throw new OfficeExportError("empty");
      }
      const resp = await $.post<PdfFileResp>("app/block/readExcelFile", {
        filePath,
      });
      const base64 = String(resp.data?.base64 || "");
      if (!resp.isOk || !base64) {
        throw new OfficeExportError("failed", resp.message || "failed");
      }
      bytes = toUint8Array(base64);
    }
    if (!bytes.length) {
      throw new OfficeExportError("empty");
    }
    return saveOfficePayload({
      filename: officeExportFileName(
        item.title || item.defaultTitle,
        pdfConf?.filePath,
        "PDF",
        "pdf",
      ),
      format: "pdf",
      bytes,
      encoding: "binary",
    });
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
        <ChartEmpty empty={!pdfConf?.filePath} loading={false}>
          <div
            ref={wrapperRef}
            className={styles.pdfContainer}
            style={{
              visibility: isPdfReady ? "visible" : "hidden",
            }}
          />
        </ChartEmpty>
      </div>
    </BlockFrame>
  );
};

export default PdfWidget;
