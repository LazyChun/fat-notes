import { domToBlob, type Options } from "modern-screenshot";

const FILE_PAGE_ATTR = "data-file-page";
const MAX_CANVAS_EDGE = 16384;
const MAX_CANVAS_PIXELS = 32000000;
// 跨域图片拉不下来时用 1 像素透明图代替，避免画布被污染后 toBlob 直接失败
const PLACEHOLDER_IMAGE =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

// 查找当前分割面板里的文件页面节点
const findFilePageElement = (panelId: string): HTMLElement | null => {
  if (!panelId || typeof document === "undefined") return null;
  const nodes = document.querySelectorAll<HTMLElement>(`[${FILE_PAGE_ATTR}]`);
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].getAttribute(FILE_PAGE_ATTR) === panelId) {
      return nodes[i];
    }
  }
  return null;
};

// 图片和 PDF 都用同一张高分辨率截图。PDF 放不下时再分页，不在这里把画面缩小
const EXPORT_CAPTURE_SCALE = 3;

// 按画布尺寸上限计算导出倍率。倍率不能再被抬高，否则超长页面会超出浏览器画布限制
const resolveScale = (width: number, height: number, targetScale: number): number => {
  const edgeLimit = Math.min(
    MAX_CANVAS_EDGE / width,
    MAX_CANVAS_EDGE / height,
  );
  const pixelLimit = Math.sqrt(MAX_CANVAS_PIXELS / (width * height));
  const limit = Math.min(edgeLimit, pixelLimit);
  const scale = Math.min(targetScale, limit);
  if (!Number.isFinite(scale) || scale <= 0) {
    return Math.min(1, Math.max(limit, 0.05));
  }
  return scale;
};

// 读取页面背景色，透明时用白色，避免导出 PNG 出现透明底
const readBackgroundColor = (element: HTMLElement): string => {
  const color = getComputedStyle(element).backgroundColor;
  if (!color || color === "transparent" || color === "rgba(0, 0, 0, 0)") {
    return "#ffffff";
  }
  return color;
};

// 截图时去掉缩放手柄和占位格，避免把编辑态控件画进图片
const keepScreenshotNode = (node: Node): boolean => {
  if (!(node instanceof Element)) return true;
  if (node.classList.contains("ui-resizable-handle")) return false;
  if (node.classList.contains("grid-stack-placeholder")) return false;
  return true;
};

// 对当前文件页面做全量截图，包含滚动区域外的内容。targetScale 用于 PDF 的更高清晰度
const captureFilePage = async (
  panelId: string,
  targetScale?: number,
): Promise<Blob> => {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });
  const page = findFilePageElement(panelId);
  if (!page) {
    throw new Error("empty");
  }
  const width = Math.ceil(Math.max(page.scrollWidth, page.clientWidth));
  const height = Math.ceil(Math.max(page.scrollHeight, page.clientHeight));
  if (width <= 0 || height <= 0) {
    throw new Error("empty");
  }
  const scale = resolveScale(
    width,
    height,
    targetScale ?? Math.min(window.devicePixelRatio || 1, 2),
  );
  const options: Options = {
    width,
    height,
    scale,
    backgroundColor: readBackgroundColor(page),
    style: {
      overflow: "visible",
      maxHeight: "none",
      height: `${height}px`,
      width: `${width}px`,
    },
    features: {
      copyScrollbar: false,
      restoreScrollPosition: false,
    },
    fetch: {
      placeholderImage: PLACEHOLDER_IMAGE,
    },
    filter: keepScreenshotNode,
    onCloneNode: (cloned) => {
      if (!(cloned instanceof HTMLElement)) return;
      cloned.style.setProperty("overflow", "visible", "important");
      cloned.style.setProperty("max-height", "none", "important");
      cloned.style.setProperty("height", `${height}px`, "important");
      cloned.style.setProperty("width", `${width}px`, "important");
    },
  };
  const blob = await domToBlob(page, options);
  if (!blob || blob.size <= 0) {
    throw new Error("failed");
  }
  return blob;
};

const readBlobAsDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

// 弹出 PNG 保存框并写入文件。取消保存时返回 false
const savePng = async (blob: Blob, filename: string): Promise<boolean> => {
  const data = await readBlobAsDataUrl(blob);
  const resp = await $.post<{ path?: string; cancelled?: boolean }>(
    "/saveScreenshot/master",
    { filename, data },
  );
  if (!resp.isOk) {
    throw new Error(resp.message || "failed");
  }
  return Boolean(resp.data?.path);
};

// 用页面名称生成安全的 png 文件名
const toPngFileName = (name: string): string => {
  const safe =
    name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim() || "page";
  const clipped = safe.slice(0, 80);
  return clipped.toLowerCase().endsWith(".png") ? clipped : `${clipped}.png`;
};

export type BoardExportFormat = "png" | "pdf";

// 用页面名称生成安全的导出文件名
const toExportFileName = (name: string, format: BoardExportFormat): string => {
  const safe =
    name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim() || "page";
  const clipped = safe.slice(0, 80).replace(/\.(png|pdf)$/i, "");
  return `${clipped}.${format}`;
};

// 弹出保存框，把当前页面写成 PNG 或 PDF。取消保存时返回 false
const saveExport = async (
  blob: Blob,
  filename: string,
  format: BoardExportFormat,
): Promise<boolean> => {
  const data = await readBlobAsDataUrl(blob);
  const resp = await $.post<{ path?: string; cancelled?: boolean }>(
    "/saveFileExport/master",
    { filename, data, format },
  );
  if (!resp.isOk) {
    throw new Error(resp.message || "failed");
  }
  return Boolean(resp.data?.path);
};

export default {
  captureFilePage,
  savePng,
  toPngFileName,
  saveExport,
  toExportFileName,
  EXPORT_CAPTURE_SCALE,
};
