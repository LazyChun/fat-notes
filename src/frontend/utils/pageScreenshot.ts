import { domToBlob, type Options } from "modern-screenshot";

const FILE_PAGE_ATTR = "data-file-page";
const MAX_CANVAS_EDGE = 16384;
const MAX_CANVAS_PIXELS = 32000000;
const MIN_SCALE = 0.25;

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

// 按画布尺寸上限计算导出倍率，避免超长页面超出浏览器画布限制
const resolveScale = (width: number, height: number): number => {
  let scale = Math.min(window.devicePixelRatio || 1, 2);
  const fits = (value: number) =>
    width * value <= MAX_CANVAS_EDGE &&
    height * value <= MAX_CANVAS_EDGE &&
    width * height * value * value <= MAX_CANVAS_PIXELS;
  while (scale > 1 && !fits(scale)) {
    scale = Math.round((scale - 0.25) * 100) / 100;
  }
  if (fits(scale)) return scale;
  const byEdge = Math.min(MAX_CANVAS_EDGE / width, MAX_CANVAS_EDGE / height);
  const byPixels = Math.sqrt(MAX_CANVAS_PIXELS / (width * height));
  return Math.max(MIN_SCALE, Math.min(1, byEdge, byPixels));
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

// 对当前文件页面做全量截图，包含滚动区域外的内容
const captureFilePage = async (panelId: string): Promise<Blob> => {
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
  const scale = resolveScale(width, height);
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

export default {
  captureFilePage,
  savePng,
  toPngFileName,
};
