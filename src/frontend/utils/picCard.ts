/**
 * 图片卡片：上传、地址解析、适配计算与拖入建卡
 */
import { BlockType, DEFAULT_BLOCK_SIZE } from "enums";
import { getServerBase } from "./serverInfo";
import blockUtils from "./block";
import basic from "./basic";

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp|svg|ico|avif|heic|heif|tiff?)$/i;

export interface NormRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FitRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const isImageFile = (file: File) => {
  if (file.type.startsWith("image/")) {
    return true;
  }
  return IMAGE_EXT.test(file.name || "");
};

export const collectImageFiles = (data?: DataTransfer | null) => {
  if (!data) {
    return [];
  }
  const files: File[] = [];
  const seen = new Set<string>();
  const push = (file: File | null) => {
    if (!file || !isImageFile(file)) {
      return;
    }
    const key = `${file.name}:${file.size}:${file.lastModified}:${file.type}`;
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    files.push(file);
  };
  Array.from(data.files || []).forEach(push);
  Array.from(data.items || []).forEach((item) => {
    if (item.kind === "file") {
      push(item.getAsFile());
    }
  });
  return files;
};

export const hasFileDrag = (data?: DataTransfer | null) => {
  const types = data?.types ? Array.from(data.types) : [];
  return types.includes("Files");
};

export const uploadImageFile = async (file: Blob, fileName?: string) => {
  const form = new FormData();
  const name =
    fileName || (file instanceof File && file.name ? file.name : "image.png");
  form.append("file", file, name);
  const resp = await $.post<{ cacheKey: string; ext: string }>(
    "app/cache/uploadImage",
    form,
  );
  if (!resp.isOk || !resp.data?.cacheKey) {
    throw new Error(resp.message || "upload failed");
  }
  return resp.data;
};

export const picCacheUrl = (cacheKey: string, ext: string) => {
  return `${getServerBase()}/app/cache/readCacheImageByKey?cacheKey=${encodeURIComponent(cacheKey)}&ext=${encodeURIComponent(ext)}`;
};

export const picProxyUrl = (url: string) => {
  return `${getServerBase()}/app/cache/readCacheImage?imageUrl=${encodeURIComponent(url)}`;
};

/** 卡片展示地址。修饰画布需要同源地址，避免画布被跨域污染。 */
export const resolvePicSrc = (
  pic?: BlockOptions.Image,
  sameOrigin = false,
) => {
  if (!pic) {
    return "";
  }
  if (pic.cacheKey && pic.ext) {
    return picCacheUrl(pic.cacheKey, pic.ext);
  }
  const url = String(pic.url || "").trim();
  if (!url) {
    return "";
  }
  if (sameOrigin && /^https?:\/\//i.test(url)) {
    return picProxyUrl(url);
  }
  return url;
};

export const describePicSource = (pic?: BlockOptions.Image) => {
  if (pic?.fileName) {
    return pic.fileName;
  }
  if (pic?.url) {
    return pic.url;
  }
  if (pic?.cacheKey) {
    return pic.cacheKey;
  }
  return "";
};

export const probeImage = (src: string) => {
  return new Promise<boolean>((resolve) => {
    if (!src) {
      resolve(false);
      return;
    }
    const img = new window.Image();
    img.onload = () => resolve(img.naturalWidth > 0);
    img.onerror = () => resolve(false);
    img.src = src;
  });
};

export const loadHtmlImage = (src: string) => {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("load image failed"));
    img.src = src;
  });
};

export const canvasToBlob = (canvas: HTMLCanvasElement, type = "image/png") => {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("empty image"));
        return;
      }
      resolve(blob);
    }, type);
  });
};

export const computeObjectFitRect = (
  cw: number,
  ch: number,
  iw: number,
  ih: number,
  fit: BlockOptions.ImageFit,
): FitRect => {
  if (cw <= 0 || ch <= 0) {
    return { x: 0, y: 0, w: 0, h: 0 };
  }
  if (fit === "fill" || iw <= 0 || ih <= 0) {
    return { x: 0, y: 0, w: cw, h: ch };
  }
  const scale =
    fit === "cover" ? Math.max(cw / iw, ch / ih) : Math.min(cw / iw, ch / ih);
  const w = iw * scale;
  const h = ih * scale;
  return {
    x: (cw - w) / 2,
    y: (ch - h) / 2,
    w,
    h,
  };
};

export const clampNormRect = (rect: NormRect): NormRect => {
  let { x, y, w, h } = rect;
  if (w < 0) {
    x += w;
    w = -w;
  }
  if (h < 0) {
    y += h;
    h = -h;
  }
  const min = 0.04;
  w = Math.max(min, w);
  h = Math.max(min, h);
  x = Math.min(Math.max(0, x), 1 - Math.min(w, 1));
  y = Math.min(Math.max(0, y), 1 - Math.min(h, 1));
  w = Math.min(w, 1 - x);
  h = Math.min(h, 1 - y);
  return { x, y, w, h };
};

const titleFromFileName = (fileName?: string) => {
  const name = String(fileName || "").trim();
  if (!name) {
    return undefined;
  }
  return name.replace(/\.[^.]+$/, "") || name;
};

/** 用已上传的缓存生成一张预览模式图片卡片 */
export const buildImageBlock = (params: {
  boardId: string;
  x: number;
  y: number;
  fileName?: string;
  cacheKey: string;
  ext: string;
}) => {
  const size = DEFAULT_BLOCK_SIZE[BlockType.pic];
  const item = blockUtils.createNewBlock(
    {
      i: basic.uuid(),
      x: params.x,
      y: params.y,
      w: size.w,
      h: size.h,
    },
    BlockType.pic,
    params.boardId,
  );
  const next: Block.Item = {
    ...item,
    title: titleFromFileName(params.fileName),
    options: {
      ...item.options,
      pic: {
        mode: "preview",
        fit: "contain",
        opacity: 1,
        cacheKey: params.cacheKey,
        ext: params.ext,
        fileName: params.fileName,
      },
    },
  };
  return next;
};
