import React, { useCallback, useEffect, useRef, useState } from "react";
import { Button, message, Segmented, Slider, Spin, Tooltip } from "antd";
import {
  ArrowRightOutlined,
  BgColorsOutlined,
  BorderOutlined,
  CheckOutlined,
  CloseOutlined,
  HighlightOutlined,
  LineOutlined,
  RedoOutlined,
  ScissorOutlined,
  UndoOutlined,
  ZoomInOutlined,
} from "@ant-design/icons";
import { useI18n } from "hooks";
import {
  canvasToBlob,
  clampNormRect,
  computeObjectFitRect,
  loadHtmlImage,
  uploadImageFile,
  type FitRect,
  type NormRect,
} from "@/utils/picCard";
import styles from "./ImageDecorate.less";

type DecorateTool = "crop" | "opacity" | "draw" | "color";

type StrokeTool = "pen" | "eraser" | "line" | "rect" | "ellipse" | "arrow";

type DrawBg = "#ffffff" | "#1f1f1f" | "transparent";

type HandleDir = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw" | "move";

type Point = { x: number; y: number };

interface ImageDecorateProps {
  src: string;
  editSrc: string;
  fit: BlockOptions.ImageFit;
  opacity: number;
  sourceLabel: string;
  onCommit: (patch: Partial<BlockOptions.Image>) => Promise<void>;
  onZoom: () => void;
}

interface PixelInfo {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
  a: number;
}

const HANDLES: Array<{ dir: HandleDir; x: string; y: string; cursor: string }> =
  [
    { dir: "nw", x: "0%", y: "0%", cursor: "nwse-resize" },
    { dir: "n", x: "50%", y: "0%", cursor: "ns-resize" },
    { dir: "ne", x: "100%", y: "0%", cursor: "nesw-resize" },
    { dir: "e", x: "100%", y: "50%", cursor: "ew-resize" },
    { dir: "se", x: "100%", y: "100%", cursor: "nwse-resize" },
    { dir: "s", x: "50%", y: "100%", cursor: "ns-resize" },
    { dir: "sw", x: "0%", y: "100%", cursor: "nesw-resize" },
    { dir: "w", x: "0%", y: "50%", cursor: "ew-resize" },
  ];

const DEFAULT_CROP: NormRect = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };

const DRAW_COLORS = [
  "#1f1f1f",
  "#1677ff",
  "#52c41a",
  "#fadb14",
  "#fa8c16",
  "#f5222d",
  "#eb2f96",
  "#722ed1",
  "#ffffff",
];

const COLOR_DEFAULT = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  hue: 0,
};

const EraserIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 16 16" fill="none" aria-hidden>
    <path
      d="M9.1 2.6 13.4 6.9 8.4 11.9H5.2L2.4 9.1 6.7 4.8"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <path
      d="M2.2 13.4h11.6"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
);

const EllipseIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 16 16" fill="none" aria-hidden>
    <ellipse
      cx="8"
      cy="8"
      rx="5.6"
      ry="3.8"
      stroke="currentColor"
      strokeWidth="1.5"
    />
  </svg>
);

const resizeNormRect = (
  start: NormRect,
  dir: HandleDir,
  dx: number,
  dy: number,
) => {
  const next = { ...start };
  if (dir === "move") {
    next.x += dx;
    next.y += dy;
    return clampNormRect(next);
  }
  if (dir.includes("e")) {
    next.w += dx;
  }
  if (dir.includes("s")) {
    next.h += dy;
  }
  if (dir.includes("w")) {
    next.x += dx;
    next.w -= dx;
  }
  if (dir.includes("n")) {
    next.y += dy;
    next.h -= dy;
  }
  return clampNormRect(next);
};

const colorFilterOf = (value: typeof COLOR_DEFAULT) =>
  `brightness(${value.brightness}%) contrast(${value.contrast}%) saturate(${value.saturate}%) hue-rotate(${value.hue}deg)`;

const drawShape = (
  ctx: CanvasRenderingContext2D,
  tool: StrokeTool,
  a: Point,
  b: Point,
  opt: { color: string; size: number; shift: boolean },
) => {
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = opt.color;
  ctx.lineWidth = opt.size;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  let end = b;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (opt.shift) {
    if (tool === "line" || tool === "arrow") {
      end =
        Math.abs(dx) > Math.abs(dy) ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
    } else {
      const side = Math.max(Math.abs(dx), Math.abs(dy));
      end = {
        x: a.x + (dx < 0 ? -side : side),
        y: a.y + (dy < 0 ? -side : side),
      };
    }
  }

  switch (tool) {
    case "line":
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
      break;
    case "rect":
      ctx.beginPath();
      ctx.rect(a.x, a.y, end.x - a.x, end.y - a.y);
      ctx.stroke();
      break;
    case "ellipse": {
      const rx = Math.abs(end.x - a.x) / 2;
      const ry = Math.abs(end.y - a.y) / 2;
      if (rx >= 0.5 && ry >= 0.5) {
        ctx.beginPath();
        ctx.ellipse(
          (a.x + end.x) / 2,
          (a.y + end.y) / 2,
          rx,
          ry,
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      }
      break;
    }
    case "arrow": {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
      const angle = Math.atan2(end.y - a.y, end.x - a.x);
      const head = Math.max(10, opt.size * 3);
      ctx.beginPath();
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(
        end.x - head * Math.cos(angle - Math.PI / 7),
        end.y - head * Math.sin(angle - Math.PI / 7),
      );
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(
        end.x - head * Math.cos(angle + Math.PI / 7),
        end.y - head * Math.sin(angle + Math.PI / 7),
      );
      ctx.stroke();
      break;
    }
    default:
      break;
  }
  ctx.restore();
};

const paintStroke = (
  ctx: CanvasRenderingContext2D,
  from: Point | null,
  to: Point,
  opt: { color: string; size: number; erase: boolean },
) => {
  ctx.save();
  ctx.globalCompositeOperation = opt.erase ? "destination-out" : "source-over";
  ctx.strokeStyle = opt.color;
  ctx.fillStyle = opt.color;
  ctx.lineWidth = opt.size;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (!from) {
    ctx.arc(to.x, to.y, Math.max(opt.size / 2, 0.5), 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }
  ctx.restore();
};

const ImageDecorate = (props: ImageDecorateProps) => {
  const { src, editSrc, fit, opacity, sourceLabel, onCommit, onZoom } = props;
  const i18n = useI18n();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const drawRef = useRef<HTMLCanvasElement | null>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const contentBoxRef = useRef<FitRect | null>(null);
  const drawingRef = useRef(false);
  const startRef = useRef<Point>({ x: 0, y: 0 });
  const lastPointRef = useRef<Point | null>(null);
  const shapeBaseRef = useRef<ImageData | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const historyInkRef = useRef<boolean[]>([]);
  const historyIndexRef = useRef(-1);
  const [tool, setTool] = useState<DecorateTool | null>(null);
  const [contentBox, setContentBox] = useState<FitRect | null>(null);
  const [crop, setCrop] = useState<NormRect>(DEFAULT_CROP);
  const [opacityValue, setOpacityValue] = useState(Math.round(opacity * 100));
  const [tolerance, setTolerance] = useState(32);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<PixelInfo | null>(null);
  const [stroke, setStroke] = useState<StrokeTool>("pen");
  const [brushColor, setBrushColor] = useState(DRAW_COLORS[1]);
  const [brushSize, setBrushSize] = useState(4);
  const [drawBg, setDrawBg] = useState<DrawBg>("transparent");
  const [hasInk, setHasInk] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [brightness, setBrightness] = useState(COLOR_DEFAULT.brightness);
  const [contrast, setContrast] = useState(COLOR_DEFAULT.contrast);
  const [saturate, setSaturate] = useState(COLOR_DEFAULT.saturate);
  const [hue, setHue] = useState(COLOR_DEFAULT.hue);
  const [busy, setBusy] = useState(false);

  contentBoxRef.current = contentBox;

  const colorValue = { brightness, contrast, saturate, hue };
  const colorFilter = colorFilterOf(colorValue);
  const colorDirty =
    brightness !== COLOR_DEFAULT.brightness ||
    contrast !== COLOR_DEFAULT.contrast ||
    saturate !== COLOR_DEFAULT.saturate ||
    hue !== COLOR_DEFAULT.hue;

  const editFit: BlockOptions.ImageFit =
    tool === "crop" || tool === "draw" || tool === "color" || picking
      ? "contain"
      : fit;

  const measure = useCallback(() => {
    const stage = stageRef.current;
    const image = imageRef.current;
    if (!stage || !image || !image.naturalWidth) {
      return;
    }
    setContentBox(
      computeObjectFitRect(
        stage.clientWidth,
        stage.clientHeight,
        image.naturalWidth,
        image.naturalHeight,
        editFit,
      ),
    );
  }, [editFit]);

  useEffect(() => {
    setOpacityValue(Math.round((opacity ?? 1) * 100));
  }, [opacity]);

  useEffect(() => {
    setContentBox(null);
    sourceCanvasRef.current = null;
    setHasInk(false);
  }, [src]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    const observer = new ResizeObserver(() => measure());
    observer.observe(stage);
    return () => observer.disconnect();
  }, [measure]);

  useEffect(() => {
    measure();
  }, [measure, tool]);

  const ensureSourceCanvas = useCallback(async () => {
    if (sourceCanvasRef.current) {
      return sourceCanvasRef.current;
    }
    const image = await loadHtmlImage(editSrc);
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("canvas unavailable");
    }
    ctx.drawImage(image, 0, 0);
    ctx.getImageData(0, 0, 1, 1);
    sourceCanvasRef.current = canvas;
    return canvas;
  }, [editSrc]);

  const readPixel = useCallback(
    async (clientX: number, clientY: number) => {
      const stage = stageRef.current;
      if (!stage || !contentBox || contentBox.w <= 0 || contentBox.h <= 0) {
        return null;
      }
      const stageRect = stage.getBoundingClientRect();
      const localX = clientX - stageRect.left - contentBox.x;
      const localY = clientY - stageRect.top - contentBox.y;
      if (
        localX < 0 ||
        localY < 0 ||
        localX > contentBox.w ||
        localY > contentBox.h
      ) {
        return null;
      }
      const canvas = await ensureSourceCanvas();
      const nx = Math.min(
        canvas.width - 1,
        Math.max(0, Math.floor((localX / contentBox.w) * canvas.width)),
      );
      const ny = Math.min(
        canvas.height - 1,
        Math.max(0, Math.floor((localY / contentBox.h) * canvas.height)),
      );
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        return null;
      }
      const data = ctx.getImageData(nx, ny, 1, 1).data;
      const info: PixelInfo = {
        x: nx,
        y: ny,
        r: data[0],
        g: data[1],
        b: data[2],
        a: data[3],
      };
      return info;
    },
    [contentBox, ensureSourceCanvas],
  );

  const resetColorAdjust = () => {
    setBrightness(COLOR_DEFAULT.brightness);
    setContrast(COLOR_DEFAULT.contrast);
    setSaturate(COLOR_DEFAULT.saturate);
    setHue(COLOR_DEFAULT.hue);
  };

  const selectTool = (next: DecorateTool) => {
    setTool((current) => (current === next ? null : next));
    setPicking(false);
    resetColorAdjust();
    if (next === "crop") {
      setCrop(DEFAULT_CROP);
    }
  };

  const runEdit = async (task: () => Promise<Partial<BlockOptions.Image>>) => {
    setBusy(true);
    try {
      const patch = await task();
      await onCommit(patch);
      setTool(null);
      setPicking(false);
      setHasInk(false);
      sourceCanvasRef.current = null;
      message.success(i18n.text("block.pic.edit.applied"));
    } catch (error) {
      console.error(error);
      message.error(i18n.text("block.pic.edit.failed"));
    } finally {
      setBusy(false);
    }
  };

  const applyCrop = () => {
    void runEdit(async () => {
      const image = await loadHtmlImage(editSrc);
      const sx = Math.round(crop.x * image.naturalWidth);
      const sy = Math.round(crop.y * image.naturalHeight);
      const sw = Math.max(1, Math.round(crop.w * image.naturalWidth));
      const sh = Math.max(1, Math.round(crop.h * image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("canvas unavailable");
      }
      ctx.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
      const blob = await canvasToBlob(canvas);
      const uploaded = await uploadImageFile(blob, "cropped.png");
      return {
        cacheKey: uploaded.cacheKey,
        ext: uploaded.ext,
        url: undefined,
        fileName: "cropped.png",
      };
    });
  };

  const applyKnockout = () => {
    if (!picked) {
      return;
    }
    const target = picked;
    void runEdit(async () => {
      const source = await ensureSourceCanvas();
      const canvas = document.createElement("canvas");
      canvas.width = source.width;
      canvas.height = source.height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        throw new Error("canvas unavailable");
      }
      ctx.drawImage(source, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      const limit = tolerance;
      for (let i = 0; i < data.length; i += 4) {
        const dist = Math.hypot(
          data[i] - target.r,
          data[i + 1] - target.g,
          data[i + 2] - target.b,
        );
        if (dist <= limit) {
          data[i + 3] = 0;
        }
      }
      ctx.putImageData(imageData, 0, 0);
      const blob = await canvasToBlob(canvas);
      const uploaded = await uploadImageFile(blob, "transparent.png");
      return {
        cacheKey: uploaded.cacheKey,
        ext: uploaded.ext,
        url: undefined,
        fileName: "transparent.png",
      };
    });
  };

  const applyDraw = () => {
    const drawCanvas = drawRef.current;
    if (!drawCanvas || (!hasInk && drawBg === "transparent")) {
      return;
    }
    void runEdit(async () => {
      const image = await loadHtmlImage(editSrc);
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("canvas unavailable");
      }
      if (drawBg !== "transparent") {
        ctx.fillStyle = drawBg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(image, 0, 0);
      ctx.drawImage(drawCanvas, 0, 0, canvas.width, canvas.height);
      const blob = await canvasToBlob(canvas);
      const uploaded = await uploadImageFile(blob, "drawing.png");
      return {
        cacheKey: uploaded.cacheKey,
        ext: uploaded.ext,
        url: undefined,
        fileName: "drawing.png",
      };
    });
  };

  const applyColor = () => {
    if (!colorDirty) {
      return;
    }
    const filter = colorFilter;
    void runEdit(async () => {
      const image = await loadHtmlImage(editSrc);
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("canvas unavailable");
      }
      ctx.filter = filter;
      ctx.drawImage(image, 0, 0);
      ctx.filter = "none";
      const blob = await canvasToBlob(canvas);
      const uploaded = await uploadImageFile(blob, "color.png");
      return {
        cacheKey: uploaded.cacheKey,
        ext: uploaded.ext,
        url: undefined,
        fileName: "color.png",
      };
    });
  };

  const startCropDrag = (event: React.PointerEvent, dir: HandleDir) => {
    if (!contentBox || contentBox.w <= 0 || contentBox.h <= 0) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startY = event.clientY;
    const start = crop;
    const box = contentBox;
    const move = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / box.w;
      const dy = (ev.clientY - startY) / box.h;
      setCrop(resizeNormRect(start, dir, dx, dy));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const canvasPoint = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = drawRef.current;
    if (!canvas) {
      return { x: 0, y: 0 };
    }
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  };

  const drawContext = () => {
    const canvas = drawRef.current;
    if (!canvas) {
      return null;
    }
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      return null;
    }
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { canvas, ctx };
  };

  const pushHistory = (ink: boolean) => {
    const ready = drawContext();
    if (!ready) {
      return;
    }
    const shot = ready.ctx.getImageData(
      0,
      0,
      ready.canvas.width,
      ready.canvas.height,
    );
    const images = historyRef.current.slice(0, historyIndexRef.current + 1);
    const flags = historyInkRef.current.slice(0, historyIndexRef.current + 1);
    images.push(shot);
    flags.push(ink);
    if (images.length > 40) {
      images.shift();
      flags.shift();
    }
    historyRef.current = images;
    historyInkRef.current = flags;
    historyIndexRef.current = images.length - 1;
    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(false);
    setHasInk(ink);
  };

  const restoreHistory = (index: number) => {
    const ready = drawContext();
    const shot = historyRef.current[index];
    if (!ready || !shot) {
      return;
    }
    ready.ctx.putImageData(shot, 0, 0);
    historyIndexRef.current = index;
    setCanUndo(index > 0);
    setCanRedo(index < historyRef.current.length - 1);
    setHasInk(historyInkRef.current[index]);
  };

  useEffect(() => {
    if (tool !== "draw") {
      drawingRef.current = false;
      lastPointRef.current = null;
      shapeBaseRef.current = null;
      return;
    }
    const canvas = drawRef.current;
    const box = contentBoxRef.current;
    if (!canvas || !box || box.w <= 0 || box.h <= 0) {
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(box.w * dpr));
    const height = Math.max(1, Math.round(box.h * dpr));
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      return;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, box.w, box.h);
    historyRef.current = [ctx.getImageData(0, 0, width, height)];
    historyInkRef.current = [false];
    historyIndexRef.current = 0;
    setCanUndo(false);
    setCanRedo(false);
    setHasInk(false);
  }, [tool, contentBox?.w, contentBox?.h]);

  const onDrawDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) {
      return;
    }
    const ready = drawContext();
    if (!ready) {
      return;
    }
    event.preventDefault();
    try {
      ready.canvas.setPointerCapture(event.pointerId);
    } catch {
      // 个别输入设备拿不到 pointer capture，仍然继续这一笔
    }
    drawingRef.current = true;
    const point = canvasPoint(event);
    startRef.current = point;
    lastPointRef.current = point;
    if (stroke === "pen" || stroke === "eraser") {
      paintStroke(ready.ctx, null, point, {
        color: brushColor,
        size: brushSize,
        erase: stroke === "eraser",
      });
      return;
    }
    shapeBaseRef.current = ready.ctx.getImageData(
      0,
      0,
      ready.canvas.width,
      ready.canvas.height,
    );
    drawShape(ready.ctx, stroke, point, point, {
      color: brushColor,
      size: brushSize,
      shift: event.shiftKey,
    });
  };

  const onDrawMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) {
      return;
    }
    const ready = drawContext();
    if (!ready) {
      return;
    }
    const point = canvasPoint(event);
    if (stroke === "pen" || stroke === "eraser") {
      paintStroke(ready.ctx, lastPointRef.current, point, {
        color: brushColor,
        size: brushSize,
        erase: stroke === "eraser",
      });
      lastPointRef.current = point;
      return;
    }
    if (shapeBaseRef.current) {
      ready.ctx.putImageData(shapeBaseRef.current, 0, 0);
    }
    drawShape(ready.ctx, stroke, startRef.current, point, {
      color: brushColor,
      size: brushSize,
      shift: event.shiftKey,
    });
  };

  const onDrawUp = () => {
    if (!drawingRef.current) {
      return;
    }
    drawingRef.current = false;
    lastPointRef.current = null;
    shapeBaseRef.current = null;
    pushHistory(true);
  };

  const undoDraw = () => {
    if (historyIndexRef.current <= 0) {
      return;
    }
    restoreHistory(historyIndexRef.current - 1);
  };

  const redoDraw = () => {
    if (historyIndexRef.current >= historyRef.current.length - 1) {
      return;
    }
    restoreHistory(historyIndexRef.current + 1);
  };

  const clearDraw = () => {
    const ready = drawContext();
    const box = contentBoxRef.current;
    if (!ready || !box) {
      return;
    }
    ready.ctx.clearRect(0, 0, box.w, box.h);
    pushHistory(false);
  };

  const pickBrushColor = (value: string) => {
    setBrushColor(value);
    setStroke((current) => (current === "eraser" ? "pen" : current));
  };

  const onStagePointer = async (event: React.PointerEvent<HTMLDivElement>) => {
    if (!picking || event.type !== "pointerdown") {
      return;
    }
    try {
      const info = await readPixel(event.clientX, event.clientY);
      if (info) {
        setPicked(info);
        setPicking(false);
      }
    } catch {
      message.error(i18n.text("block.pic.edit.failed"));
    }
  };

  const stageStyle =
    tool === "draw" && drawBg !== "transparent"
      ? { background: drawBg, backgroundImage: "none" }
      : undefined;

  const strokeOptions: Array<{ value: StrokeTool; label: React.ReactNode }> = [
    {
      value: "pen",
      label: (
        <span className={styles.segLabel}>
          <HighlightOutlined />
          {i18n.text("block.pic.draw.pen")}
        </span>
      ),
    },
    {
      value: "eraser",
      label: (
        <span className={styles.segLabel}>
          <EraserIcon />
          {i18n.text("block.pic.draw.eraser")}
        </span>
      ),
    },
    {
      value: "line",
      label: (
        <span className={styles.segLabel}>
          <LineOutlined />
          {i18n.text("block.pic.draw.line")}
        </span>
      ),
    },
    {
      value: "rect",
      label: (
        <span className={styles.segLabel}>
          <BorderOutlined />
          {i18n.text("block.pic.draw.rect")}
        </span>
      ),
    },
    {
      value: "ellipse",
      label: (
        <span className={styles.segLabel}>
          <EllipseIcon />
          {i18n.text("block.pic.draw.ellipse")}
        </span>
      ),
    },
    {
      value: "arrow",
      label: (
        <span className={styles.segLabel}>
          <ArrowRightOutlined />
          {i18n.text("block.pic.draw.arrow")}
        </span>
      ),
    },
  ];

  return (
    <div className={styles.wrap}>
      <div
        ref={stageRef}
        className={styles.stage}
        style={stageStyle}
        onPointerDown={(event) => {
          void onStagePointer(event);
        }}
      >
        <img
          ref={imageRef}
          src={src}
          alt={sourceLabel || "image"}
          draggable={false}
          className={styles.image}
          style={{
            objectFit: editFit,
            opacity: (opacityValue ?? 100) / 100,
            cursor: picking ? "crosshair" : undefined,
            filter: tool === "color" ? colorFilter : undefined,
          }}
          onLoad={() => measure()}
        />
        {tool === "draw" && contentBox ? (
          <canvas
            ref={drawRef}
            className={styles.drawCanvas}
            style={{
              left: contentBox.x,
              top: contentBox.y,
              width: contentBox.w,
              height: contentBox.h,
              cursor: stroke === "eraser" ? "cell" : "crosshair",
            }}
            onPointerDown={onDrawDown}
            onPointerMove={onDrawMove}
            onPointerUp={onDrawUp}
            onPointerCancel={onDrawUp}
          />
        ) : null}
        {tool === "crop" && contentBox ? (
          <div
            className={styles.cropLayer}
            style={{
              left: contentBox.x,
              top: contentBox.y,
              width: contentBox.w,
              height: contentBox.h,
            }}
          >
            <div
              className={styles.cropRect}
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.w * 100}%`,
                height: `${crop.h * 100}%`,
              }}
              onPointerDown={(event) => startCropDrag(event, "move")}
            >
              <div className={styles.cropLineV} style={{ left: "33.33%" }} />
              <div className={styles.cropLineV} style={{ left: "66.66%" }} />
              <div className={styles.cropLineH} style={{ top: "33.33%" }} />
              <div className={styles.cropLineH} style={{ top: "66.66%" }} />
              {HANDLES.map((handle) => (
                <span
                  key={handle.dir}
                  className={styles.handle}
                  style={{
                    left: handle.x,
                    top: handle.y,
                    cursor: handle.cursor,
                  }}
                  onPointerDown={(event) => startCropDrag(event, handle.dir)}
                />
              ))}
            </div>
          </div>
        ) : null}
        {busy ? (
          <div className={styles.busy}>
            <Spin />
          </div>
        ) : null}
      </div>

      {tool === "crop" ? (
        <div className={styles.panel}>
          <div className={styles.hint}>{i18n.text("block.pic.crop.hint")}</div>
          <div className={styles.actions}>
            <Button
              size="small"
              type="primary"
              icon={<CheckOutlined />}
              disabled={busy}
              onClick={applyCrop}
            >
              {i18n.text("block.pic.tool.apply")}
            </Button>
            <Button
              size="small"
              icon={<CloseOutlined />}
              onClick={() => setTool(null)}
            >
              {i18n.text("block.pic.tool.cancel")}
            </Button>
          </div>
        </div>
      ) : null}

      {tool === "opacity" ? (
        <div className={styles.panel}>
          <div className={styles.row}>
            <span className={styles.label}>
              {i18n.text("block.pic.opacity.value")}
            </span>
            <Slider
              className={styles.grow}
              min={0}
              max={100}
              value={opacityValue}
              onChange={(value: number) => setOpacityValue(value)}
              onChangeComplete={(value: number) => {
                void onCommit({ opacity: value / 100 }).catch((error) => {
                  console.error(error);
                  message.error(i18n.text("block.pic.edit.failed"));
                });
              }}
            />
            <span className={styles.value}>{opacityValue}%</span>
          </div>
          <div className={styles.row}>
            <span className={styles.label}>
              {i18n.text("block.pic.opacity.tolerance")}
            </span>
            <Slider
              className={styles.grow}
              min={0}
              max={120}
              value={tolerance}
              onChange={(value: number) => setTolerance(value)}
            />
            <span className={styles.value}>{tolerance}</span>
          </div>
          <div className={styles.hint}>
            {picking
              ? i18n.text("block.pic.opacity.pick")
              : picked
                ? i18n.text("block.pic.opacity.picked")
                : i18n.text("block.pic.opacity.knockout")}
          </div>
          <div className={styles.row}>
            {picked ? (
              <span
                className={styles.swatch}
                style={{
                  background: `rgba(${picked.r}, ${picked.g}, ${picked.b}, ${picked.a / 255})`,
                }}
              />
            ) : null}
            <div className={styles.actions}>
              <Button size="small" onClick={() => setPicking(true)}>
                {i18n.text("block.pic.opacity.pick")}
              </Button>
              <Button
                size="small"
                type="primary"
                disabled={!picked || busy}
                onClick={applyKnockout}
              >
                {i18n.text("block.pic.tool.apply")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {tool === "draw" ? (
        <div className={styles.panel}>
          <div className={styles.hint}>{i18n.text("block.pic.draw.hint")}</div>
          <div className={styles.drawBar}>
            <Segmented
              size="small"
              value={stroke}
              options={strokeOptions}
              onChange={(value) => setStroke(value as StrokeTool)}
            />
            <div className={styles.swatches}>
              {DRAW_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={
                    brushColor.toLowerCase() === color
                      ? `${styles.chip} ${styles.chipOn}`
                      : styles.chip
                  }
                  style={{ background: color }}
                  aria-label={color}
                  onClick={() => pickBrushColor(color)}
                />
              ))}
              <input
                className={styles.colorInput}
                type="color"
                value={brushColor}
                aria-label={i18n.text("block.pic.draw.color")}
                onChange={(event) => pickBrushColor(event.target.value)}
              />
            </div>
            <div className={styles.sizeBox}>
              <span className={styles.sizeLabel}>
                {i18n.text("block.pic.draw.size")}
              </span>
              <Slider
                className={styles.sizeSlider}
                min={1}
                max={40}
                value={brushSize}
                onChange={(value: number) => setBrushSize(value)}
              />
              <span className={styles.sizeValue}>{brushSize}px</span>
            </div>
            <Segmented
              size="small"
              value={drawBg}
              onChange={(value) => setDrawBg(value as DrawBg)}
              options={[
                {
                  value: "#ffffff",
                  label: i18n.text("block.pic.draw.bg.white"),
                },
                {
                  value: "#1f1f1f",
                  label: i18n.text("block.pic.draw.bg.dark"),
                },
                {
                  value: "transparent",
                  label: i18n.text("block.pic.draw.bg.clear"),
                },
              ]}
            />
          </div>
          <div className={styles.actions}>
            <Button
              size="small"
              type="primary"
              disabled={(!hasInk && drawBg === "transparent") || busy}
              onClick={applyDraw}
            >
              {i18n.text("block.pic.tool.apply")}
            </Button>
            <Tooltip title={i18n.text("block.pic.draw.undo")}>
              <Button
                size="small"
                icon={<UndoOutlined />}
                disabled={!canUndo}
                onClick={undoDraw}
              />
            </Tooltip>
            <Tooltip title={i18n.text("block.pic.draw.redo")}>
              <Button
                size="small"
                icon={<RedoOutlined />}
                disabled={!canRedo}
                onClick={redoDraw}
              />
            </Tooltip>
            <Button size="small" onClick={clearDraw}>
              {i18n.text("block.pic.tool.clear")}
            </Button>
            <Button size="small" onClick={() => setTool(null)}>
              {i18n.text("block.pic.tool.cancel")}
            </Button>
          </div>
        </div>
      ) : null}

      {tool === "color" ? (
        <div className={styles.panel}>
          <div className={styles.hint}>{i18n.text("block.pic.color.hint")}</div>
          <div className={styles.row}>
            <span className={styles.label}>
              {i18n.text("block.pic.color.brightness")}
            </span>
            <Slider
              className={styles.grow}
              min={0}
              max={200}
              value={brightness}
              onChange={(value: number) => setBrightness(value)}
            />
            <span className={styles.value}>{brightness}%</span>
          </div>
          <div className={styles.row}>
            <span className={styles.label}>
              {i18n.text("block.pic.color.contrast")}
            </span>
            <Slider
              className={styles.grow}
              min={0}
              max={200}
              value={contrast}
              onChange={(value: number) => setContrast(value)}
            />
            <span className={styles.value}>{contrast}%</span>
          </div>
          <div className={styles.row}>
            <span className={styles.label}>
              {i18n.text("block.pic.color.saturate")}
            </span>
            <Slider
              className={styles.grow}
              min={0}
              max={200}
              value={saturate}
              onChange={(value: number) => setSaturate(value)}
            />
            <span className={styles.value}>{saturate}%</span>
          </div>
          <div className={styles.row}>
            <span className={styles.label}>
              {i18n.text("block.pic.color.hue")}
            </span>
            <Slider
              className={styles.grow}
              min={-180}
              max={180}
              value={hue}
              onChange={(value: number) => setHue(value)}
            />
            <span className={styles.value}>{hue}°</span>
          </div>
          <div className={styles.actions}>
            <Button
              size="small"
              type="primary"
              disabled={!colorDirty || busy}
              onClick={applyColor}
            >
              {i18n.text("block.pic.tool.apply")}
            </Button>
            <Button
              size="small"
              disabled={!colorDirty}
              onClick={resetColorAdjust}
            >
              {i18n.text("block.pic.color.reset")}
            </Button>
            <Button size="small" onClick={() => setTool(null)}>
              {i18n.text("block.pic.tool.cancel")}
            </Button>
          </div>
        </div>
      ) : null}

      <div className={styles.toolbar}>
        <Tooltip title={i18n.text("block.pic.tool.crop")}>
          <Button
            size="small"
            type={tool === "crop" ? "primary" : "default"}
            icon={<ScissorOutlined />}
            onClick={() => selectTool("crop")}
          />
        </Tooltip>
        <Tooltip title={i18n.text("block.pic.tool.opacity")}>
          <Button
            size="small"
            type={tool === "opacity" ? "primary" : "default"}
            onClick={() => selectTool("opacity")}
          >
            {i18n.text("block.pic.tool.opacity")}
          </Button>
        </Tooltip>
        <Tooltip title={i18n.text("block.pic.tool.draw")}>
          <Button
            size="small"
            type={tool === "draw" ? "primary" : "default"}
            icon={<HighlightOutlined />}
            onClick={() => selectTool("draw")}
          />
        </Tooltip>
        <Tooltip title={i18n.text("block.pic.tool.color")}>
          <Button
            size="small"
            type={tool === "color" ? "primary" : "default"}
            icon={<BgColorsOutlined />}
            onClick={() => selectTool("color")}
          />
        </Tooltip>
        <Tooltip title={i18n.text("block.pic.preview.zoom")}>
          <Button size="small" icon={<ZoomInOutlined />} onClick={onZoom} />
        </Tooltip>
      </div>
    </div>
  );
};

export default ImageDecorate;
