/**
 * 看板拖入 / 粘贴建卡。
 * 能粘贴成卡片的文件拖进来也建同样的卡片：图片和视频进缓存，文本写成 Markdown，
 * Excel / Word / PPT / PDF 引用原文件路径。
 */
import { message } from "antd";
import {
  finishPasteMessage,
  pasteClipboardAsBlocks,
  placeClipboardItems,
  type ClipboardPasteItem,
  type PasteKind,
} from "@/components/frame/PrimarySideBar/components/FilesManage/pasteClipboardAsBlocks";
import { uploadImageFile } from "@/utils/picCard";
import { uploadVideoFile, videoTooLarge } from "@/utils/videoCard";

const MAX_ITEMS = 40;
const MAX_TEXT_CHARS = 2_000_000;
const MAX_TEXT_BYTES = 8 * 1024 * 1024;
const MAX_JSON_BYTES = 32 * 1024 * 1024;
const MAX_JSON_PARSE_BYTES = 4 * 1024 * 1024;

const EXT_KIND: Record<string, PasteKind | "json"> = {
  png: "image",
  jpg: "image",
  jpeg: "image",
  gif: "image",
  webp: "image",
  bmp: "image",
  svg: "image",
  ico: "image",
  avif: "image",
  heic: "image",
  heif: "image",
  tif: "image",
  tiff: "image",
  mp4: "video",
  webm: "video",
  ogg: "video",
  ogv: "video",
  mov: "video",
  m4v: "video",
  md: "markdown",
  markdown: "markdown",
  txt: "markdown",
  text: "markdown",
  xlsx: "excel",
  xlsm: "excel",
  xls: "excel",
  csv: "excel",
  docx: "word",
  doc: "word",
  pptx: "ppt",
  fatppt: "ppt",
  pptl: "ppt",
  pdf: "pdf",
  json: "json",
};

const MIME_KIND: Record<string, PasteKind> = {
  "text/csv": "excel",
  "application/csv": "excel",
  "text/comma-separated-values": "excel",
  "application/vnd.ms-excel": "excel",
  "application/vnd.ms-excel.sheet.macroenabled.12": "excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "excel",
  "application/msword": "word",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "word",
  "application/vnd.ms-powerpoint": "ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation":
    "ppt",
  "application/pdf": "pdf",
  "text/markdown": "markdown",
  "text/x-markdown": "markdown",
  "text/plain": "markdown",
};

const HINT_KEY: Record<PasteKind, string> = {
  image: "block.file.drop.hint.image",
  video: "block.file.drop.hint.video",
  markdown: "block.file.drop.hint.markdown",
  excel: "block.file.drop.hint.excel",
  word: "block.file.drop.hint.word",
  ppt: "block.file.drop.hint.ppt",
  pdf: "block.file.drop.hint.pdf",
};

const PATH_KINDS = new Set<PasteKind>(["excel", "word", "ppt", "pdf"]);

const BLOCK_TYPE: Record<PasteKind, string> = {
  image: "pic",
  video: "video",
  markdown: "markdown",
  excel: "excel",
  word: "word",
  ppt: "ppt",
  pdf: "pdf",
};

interface DroppedPath {
  name: string;
  path: string;
}

interface PlannedFile {
  file: File;
  kind: PasteKind;
}

const t = (id: string, values?: Record<string, string | number>) => {
  return window.i18n?.text(id, values) || id;
};

const fileExt = (name: string) => {
  const match = /\.([^.]+)$/.exec(name.trim());
  return (match?.[1] || "").toLowerCase();
};

const displayName = (file: File) => file.name || "file";

export const kindFromName = (name: string): PasteKind | "json" | null => {
  const ext = fileExt(name);
  if (!ext) return null;
  return EXT_KIND[ext] || null;
};

export const kindFromMime = (mime: string): PasteKind | null => {
  const normalized = mime.split(";")[0].trim().toLowerCase();
  if (!normalized || normalized === "application/octet-stream") return null;
  if (normalized.startsWith("image/")) return "image";
  if (normalized.startsWith("video/")) return "video";
  return MIME_KIND[normalized] || null;
};

export const blockTypeForKind = (kind: PasteKind) => BLOCK_TYPE[kind];

export const layoutKindForFiles = (files: File[]): PasteKind => {
  for (const file of files) {
    const named = kindFromName(file.name || "");
    if (named && named !== "json") return named;
    const fromMime = kindFromMime(file.type || "");
    if (fromMime) return fromMime;
  }
  return "excel";
};

/** 办公文件和可能是办公文档的 json 必须拿到原路径，和粘贴一样引用原文件。 */
export const filesNeedOriginalPath = (files: File[]) => {
  return files.some((file) => {
    const named = kindFromName(file.name || "");
    if (
      named === "json" ||
      named === "excel" ||
      named === "word" ||
      named === "ppt" ||
      named === "pdf"
    ) {
      return true;
    }
    const fromMime = kindFromMime(file.type || "");
    return !!fromMime && PATH_KINDS.has(fromMime);
  });
};

const dedupeFiles = (files: File[]) => {
  const seen = new Set<string>();
  const result: File[] = [];
  files.forEach((file) => {
    if (!file) return;
    const key = `${file.name}:${file.size}:${file.lastModified}:${file.type}`;
    if (seen.has(key)) return;
    seen.add(key);
    result.push(file);
  });
  return result;
};

export const collectBoardFiles = (data?: DataTransfer | null) => {
  if (!data) return [];
  const files: File[] = [];
  Array.from(data.files || []).forEach((file) => files.push(file));
  Array.from(data.items || []).forEach((item) => {
    if (item.kind !== "file") return;
    const file = item.getAsFile();
    if (file) files.push(file);
  });
  return dedupeFiles(files);
};

const peekKinds = (data: DataTransfer): Array<PasteKind | "json" | null> => {
  const fromFiles = Array.from(data.files || []).map(
    (file) => kindFromName(file.name || "") || kindFromMime(file.type || ""),
  );
  if (fromFiles.some((item) => item)) return fromFiles;
  const fromItems: Array<PasteKind | "json" | null> = [];
  Array.from(data.items || []).forEach((item) => {
    if (item.kind !== "file") return;
    fromItems.push(kindFromMime(item.type || ""));
  });
  if (fromItems.length) return fromItems;
  return fromFiles;
};

/** 拖过看板时的提示。认不出类型时用通用文案，避免把 Excel 说成图片。 */
export const dropHintKey = (data?: DataTransfer | null) => {
  if (!data) return null;
  const types = data.types ? Array.from(data.types) : [];
  if (!types.includes("Files")) return null;
  const kinds = peekKinds(data);
  if (!kinds.length) return "block.file.drop.hint.cards";
  const known = kinds.filter(
    (item): item is PasteKind => !!item && item !== "json",
  );
  if (
    known.length === kinds.length &&
    known.length > 0 &&
    known.every((item) => item === known[0])
  ) {
    return HINT_KEY[known[0]];
  }
  return "block.file.drop.hint.cards";
};

const classifyJson = async (file: File): Promise<PasteKind | null> => {
  if (file.size <= 0 || file.size > MAX_JSON_BYTES) return null;
  let sample = "";
  try {
    sample = await file.slice(0, 256 * 1024).text();
  } catch {
    return null;
  }
  let hint: PasteKind | null = null;
  if (sample.includes('"slides"')) hint = "ppt";
  else if (sample.includes('"sheetOrder"') || sample.includes('"sheets"')) {
    hint = "excel";
  } else if (sample.includes('"dataStream"') || sample.includes('"textRuns"')) {
    hint = "word";
  } else {
    return null;
  }
  if (file.size > MAX_JSON_PARSE_BYTES) return hint;
  try {
    const data = JSON.parse(await file.text()) as Record<string, unknown>;
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    if (Array.isArray(data.slides)) return "ppt";
    if ("sheets" in data || "sheetOrder" in data) return "excel";
    const body = data.body;
    if (
      body &&
      typeof body === "object" &&
      ("dataStream" in body || "textRuns" in body)
    ) {
      return "word";
    }
    return null;
  } catch {
    return hint;
  }
};

const resolveKind = async (file: File): Promise<PasteKind | null> => {
  const named = kindFromName(file.name || "");
  if (named === "json") return classifyJson(file);
  if (named) return named;
  return kindFromMime(file.type || "");
};

type WebviewDropWindow = Window & {
  chrome?: {
    webview?: {
      postMessageWithAdditionalObjects?: (
        message: string,
        objects: FileList | File[],
      ) => void;
    };
  };
  pywebview?: {
    api?: { take_dropped_paths?: () => Promise<DroppedPath[]> };
  };
};

/**
 * 必须在 drop 回调里同步调用。等分类、上传之后再要路径，WebView2 不会再给原文件位置。
 * 优先传事件里的 FileList；只有 FileList 为空时才退回已经取出的 File。
 */
export const captureDroppedPaths = (
  data?: DataTransfer | null,
  fallback: File[] = [],
): Promise<DroppedPath[]> => {
  const list = data?.files;
  const payload: FileList | File[] = list && list.length ? list : fallback;
  if (!payload.length) return Promise.resolve([]);
  const host = window as WebviewDropWindow;
  try {
    host.chrome?.webview?.postMessageWithAdditionalObjects?.(
      "FilesDropped",
      payload,
    );
  } catch (error) {
    console.error(error);
  }
  const take = host.pywebview?.api?.take_dropped_paths;
  if (!take) return Promise.resolve([]);
  return take().catch((error): DroppedPath[] => {
    console.error(error);
    return [];
  });
};

const assignPaths = (files: File[], dropped: DroppedPath[]) => {
  const map = new Map<File, string>();
  files.forEach((file) => {
    const inline = (file as File & { path?: string }).path;
    if (inline) map.set(file, inline);
  });
  const pending = files.filter((file) => !map.has(file));
  if (!pending.length || !dropped.length) return map;
  if (dropped.length === 1 && pending.length === 1 && dropped[0]?.path) {
    map.set(pending[0], dropped[0].path);
    return map;
  }
  const indexAligned =
    dropped.length === pending.length &&
    dropped.every(
      (item, index) => !item?.name || item.name === pending[index]?.name,
    );
  if (indexAligned) {
    pending.forEach((file, index) => {
      if (dropped[index]?.path) map.set(file, dropped[index].path);
    });
    return map;
  }
  const pools = new Map<string, string[]>();
  dropped.forEach((item) => {
    if (!item?.path) return;
    const list = pools.get(item.name) || [];
    list.push(item.path);
    pools.set(item.name, list);
  });
  pending.forEach((file) => {
    const path = pools.get(file.name)?.shift();
    if (path) map.set(file, path);
  });
  return map;
};

const decodeText = (buffer: ArrayBuffer) => {
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes);
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    try {
      return new TextDecoder("gbk").decode(bytes);
    } catch {
      return new TextDecoder("utf-8").decode(bytes);
    }
  }
};

const toPayload = async (
  file: File,
  kind: PasteKind,
  filePath: string | undefined,
  errors: string[],
): Promise<ClipboardPasteItem | null> => {
  const name = displayName(file);
  try {
    if (kind === "image") {
      const uploaded = await uploadImageFile(file);
      return {
        kind,
        fileName: file.name,
        cacheKey: uploaded.cacheKey,
        ext: uploaded.ext,
      };
    }
    if (kind === "video") {
      if (videoTooLarge(file)) {
        errors.push(t("block.file.drop.tooLarge", { name }));
        return null;
      }
      const uploaded = await uploadVideoFile(file);
      return {
        kind,
        fileName: file.name,
        cacheKey: uploaded.cacheKey,
        ext: uploaded.ext,
      };
    }
    if (kind === "markdown") {
      if (file.size > MAX_TEXT_BYTES) {
        errors.push(t("block.file.drop.failedFile", { name }));
        return null;
      }
      const text = decodeText(await file.arrayBuffer()).replace(/\u0000/g, "");
      if (!text.trim()) {
        errors.push(t("block.file.drop.emptyFile", { name }));
        return null;
      }
      return {
        kind,
        fileName: file.name,
        text:
          text.length > MAX_TEXT_CHARS ? text.slice(0, MAX_TEXT_CHARS) : text,
      };
    }
    if (!filePath) {
      errors.push(t("block.file.drop.noPath", { name }));
      return null;
    }
    return {
      kind,
      fileName: file.name,
      filePath,
      fileType: fileExt(file.name || "") || kind,
    };
  } catch (error) {
    console.error(error);
    errors.push(t("block.file.drop.failedFile", { name }));
    return null;
  }
};

export const importBoardFiles = async (
  boardId: string,
  files: File[],
  anchor?: { x: number; y: number },
  droppedPaths?: Promise<DroppedPath[]>,
) => {
  if (!boardId || boardId === "new") return;
  const errors: string[] = [];
  const planned: PlannedFile[] = [];
  for (const file of files) {
    const kind = await resolveKind(file);
    if (!kind) {
      errors.push(
        t("block.file.drop.unsupportedFile", { name: displayName(file) }),
      );
      continue;
    }
    planned.push({ file, kind });
  }
  if (!planned.length) {
    message.warning(
      errors.length === 1 ? errors[0] : t("block.file.drop.none"),
    );
    return;
  }
  const messageKey = `file-drop-${boardId}`;
  message.loading({
    content: t("file.manage.paste.creating"),
    key: messageKey,
    duration: 0,
  });
  try {
    const limited = planned.slice(0, MAX_ITEMS);
    const truncated = planned.length > MAX_ITEMS;
    const needsPath = limited.some((item) => PATH_KINDS.has(item.kind));
    const pathMap = needsPath
      ? assignPaths(limited.map((item) => item.file), (await droppedPaths) || [])
      : new Map<File, string>();
    const payloads: ClipboardPasteItem[] = [];
    for (const item of limited) {
      const payload = await toPayload(
        item.file,
        item.kind,
        pathMap.get(item.file),
        errors,
      );
      if (payload) payloads.push(payload);
    }
    const placed = await placeClipboardItems(boardId, payloads, anchor);
    finishPasteMessage(
      messageKey,
      placed.created,
      errors.concat(placed.errors),
      truncated,
      MAX_ITEMS,
    );
  } catch (error) {
    console.error(error);
    message.error({
      content: t("file.manage.paste.failed"),
      key: messageKey,
    });
  }
};

export const pasteBoardFiles = async (
  boardId: string,
  files: File[],
  anchor?: { x: number; y: number },
) => {
  if (filesNeedOriginalPath(files)) {
    await pasteClipboardAsBlocks(boardId, anchor);
    return;
  }
  await importBoardFiles(boardId, files, anchor);
};
