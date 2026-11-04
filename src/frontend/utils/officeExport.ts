import { getWindowUid } from "./windowUid";

export type OfficeExportFormat = "xlsx" | "docx" | "pptx" | "pdf";
export type OfficeExportEncoding = "binary" | "json";

const OFFICE_TYPES = new Set(["excel", "word", "ppt", "pdf"]);

export const isOfficeBlockType = (type?: string) =>
  OFFICE_TYPES.has(String(type || ""));

export class OfficeExportCancelled extends Error {
  constructor() {
    super("cancelled");
    this.name = "OfficeExportCancelled";
  }
}

export class OfficeExportError extends Error {
  code: "empty" | "failed";

  constructor(code: "empty" | "failed", message: string = code) {
    super(message);
    this.name = "OfficeExportError";
    this.code = code;
  }
}

export const isExportCancelled = (error: unknown) =>
  error instanceof OfficeExportCancelled;

type OfficeExporter = () => Promise<string>;

interface RegisteredExporter {
  exportFile: OfficeExporter;
  inConfig: boolean;
}

const exporters = new Map<string, RegisteredExporter>();

// 配置预览里的副本不覆盖画布上正在编辑的卡片
export const registerOfficeExporter = (
  blockId: string,
  exportFile: OfficeExporter,
  inConfig?: boolean,
): (() => void) => {
  const current = exporters.get(blockId);
  if (inConfig && current && !current.inConfig) {
    return () => {};
  }
  exporters.set(blockId, { exportFile, inConfig: !!inConfig });
  return () => {
    const latest = exporters.get(blockId);
    if (latest?.exportFile === exportFile) {
      exporters.delete(blockId);
    }
  };
};

export const requestOfficeExport = async (blockId: string) => {
  const registered = exporters.get(blockId);
  if (!registered) return "";
  return registered.exportFile();
};

const bytesToBase64 = (bytes: Uint8Array) => {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...Array.from(chunk));
  }
  return window.btoa(binary);
};

const textToBase64 = (text: string) =>
  bytesToBase64(new TextEncoder().encode(text));

const I18N_KEY = /^[a-z0-9]+(?:\.[a-z0-9]+)+$/i;
const UUID_NAME = /^[0-9a-f]{8}-[0-9a-f-]{8,}$/i;

export const officeExportFileName = (
  title: string | undefined,
  filePath: string | undefined,
  fallback: string,
  ext: string,
) => {
  const fromPath = String(filePath || "")
    .split(/[\\/]/)
    .pop()
    ?.replace(/\.[^.]+$/, "")
    .trim();
  const fromTitle = String(title || "").trim();
  const usablePath = fromPath && !UUID_NAME.test(fromPath) ? fromPath : "";
  const usableTitle = fromTitle && !I18N_KEY.test(fromTitle) ? fromTitle : "";
  const raw = usablePath || usableTitle || fallback;
  const safe = raw
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
    .trim()
    .slice(0, 80);
  const base = (safe || fallback).replace(
    /\.(xlsx|xls|xlsm|csv|docx|doc|pptx|ppt|pdf|json|fatppt|pptl)$/i,
    "",
  );
  return `${base || fallback}.${ext}`;
};

// 弹出保存框并写入办公文件。取消时抛出 OfficeExportCancelled
export const saveOfficePayload = async (options: {
  filename: string;
  format: OfficeExportFormat;
  bytes?: Uint8Array;
  text?: string;
  encoding: OfficeExportEncoding;
}) => {
  const data =
    options.encoding === "json"
      ? textToBase64(options.text || "")
      : bytesToBase64(options.bytes || new Uint8Array());
  if (!data) {
    throw new OfficeExportError("empty");
  }
  const resp = await $.post<{ path?: string; cancelled?: boolean }>(
    `/saveOfficeFile/${getWindowUid()}`,
    {
      filename: options.filename,
      format: options.format,
      data,
      encoding: options.encoding,
    },
  );
  if (!resp.isOk) {
    throw new OfficeExportError("failed", resp.message || "failed");
  }
  if (!resp.data?.path || resp.data.cancelled) {
    throw new OfficeExportCancelled();
  }
  return resp.data.path;
};
