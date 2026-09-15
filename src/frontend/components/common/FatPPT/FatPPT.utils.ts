import React from "react";
import { basic } from "utils";
import {
  FatPPTAnimationType,
  FatPPTDocument,
  FatPPTElement,
  FatPPTElementType,
  FatPPTProps,
  FatPPTShapeType,
  FatPPTSlide,
} from "./FatPPT.types";

const DEFAULT_SLIDE_WIDTH = 1280;
const DEFAULT_SLIDE_HEIGHT = 720;
const DEFAULT_THEME_COLOR = "#1677ff";
const EMU_PER_PX = 9525;

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return !!value && typeof value === "object" && !Array.isArray(value);
};

const readValue = (
  source: Record<string, unknown>,
  keys: string[],
): unknown => {
  for (const key of keys) {
    if (key in source) {
      return source[key];
    }
  }
  return undefined;
};

const toFiniteNumber = (value: unknown) => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return undefined;
};

const normalizeLength = (value: unknown, fallback: number) => {
  const num = toFiniteNumber(value);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  // If the value is >= 5000, it's very likely in EMU because 5000px is huge for a PPT,
  // whereas 5000 EMU is just ~0.5px.
  if (Math.abs(num) >= 5000) {
    return Math.round(num / EMU_PER_PX);
  }
  return Math.round(num);
};

const toStringValue = (value: unknown, fallback = "") => {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return fallback;
};

const toTextFromRuns = (value: unknown) => {
  if (!Array.isArray(value)) {
    return "";
  }
  return value
    .map((item) => {
      if (isRecord(item)) {
        return toStringValue(
          readValue(item, ["text", "content", "value", "raw_text"]),
        );
      }
      return toStringValue(item);
    })
    .filter((item) => !!item)
    .join("");
};

const toParagraphText = (value: unknown) => {
  if (!Array.isArray(value)) {
    return "";
  }
  return value
    .map((item) => {
      if (!isRecord(item)) {
        return toStringValue(item);
      }
      const direct = toStringValue(
        readValue(item, ["text", "content", "value", "raw_text"]),
      );
      if (direct) {
        return direct;
      }
      return toTextFromRuns(readValue(item, ["runs", "items"]));
    })
    .filter((item) => !!item)
    .join("\n");
};

const normalizeText = (shape: Record<string, unknown>) => {
  const direct = toStringValue(
    readValue(shape, ["text", "content", "label", "title", "value"]),
  );
  if (direct) {
    return direct;
  }
  const paragraphs = toParagraphText(
    readValue(shape, ["paragraphs", "text_runs", "blocks"]),
  );
  if (paragraphs) {
    return paragraphs;
  }
  const runs = toTextFromRuns(readValue(shape, ["runs", "items"]));
  if (runs) {
    return runs;
  }
  return "";
};

const normalizeColor = (value: unknown, fallback: string): string => {
  if (typeof value === "string" && value.trim()) {
    const color = value.trim();
    if (
      color.startsWith("#") ||
      color.startsWith("rgb") ||
      color.startsWith("hsl") ||
      color.startsWith("var(")
    ) {
      return color;
    }
    if (/^[0-9a-fA-F]{3,8}$/.test(color)) {
      return `#${color}`;
    }
    return color;
  }
  if (Array.isArray(value) && value.length >= 3) {
    const [r, g, b, a] = value;
    if (
      typeof r === "number" &&
      typeof g === "number" &&
      typeof b === "number" &&
      typeof a === "number"
    ) {
      return `rgba(${r}, ${g}, ${b}, ${a})`;
    }
    if (
      typeof r === "number" &&
      typeof g === "number" &&
      typeof b === "number"
    ) {
      return `rgb(${r}, ${g}, ${b})`;
    }
  }
  if (isRecord(value)) {
    const rgb = toStringValue(readValue(value, ["rgb", "value", "hex"]));
    if (rgb) {
      return normalizeColor(rgb, fallback);
    }
  }
  return fallback;
};

const normalizeAnimationType = (value: unknown): FatPPTAnimationType => {
  const next = toStringValue(value).toLowerCase();
  if (
    next === "fade" ||
    next === "slide-left" ||
    next === "slide-up" ||
    next === "zoom"
  ) {
    return next;
  }
  return "none";
};

const inferElementType = (
  shape: Record<string, unknown>,
): FatPPTElementType => {
  const type = toStringValue(readValue(shape, ["type", "kind", "shape_type"]))
    .toLowerCase()
    .trim();
  if (
    type.includes("image") ||
    type.includes("picture") ||
    type.includes("photo")
  ) {
    return "image";
  }
  if (
    type.includes("shape") ||
    type.includes("rect") ||
    type.includes("ellipse") ||
    type.includes("oval")
  ) {
    const text = normalizeText(shape);
    return text ? "text" : "shape";
  }
  const src = toStringValue(
    readValue(shape, ["src", "url", "image", "dataUrl"]),
  );
  if (src) {
    return "image";
  }
  return normalizeText(shape) ? "text" : "shape";
};

const inferShapeType = (shape: Record<string, unknown>): FatPPTShapeType => {
  const value = toStringValue(
    readValue(shape, ["shapeType", "shape_type", "auto_shape_type", "type"]),
  ).toLowerCase();

  const knownShapes: FatPPTShapeType[] = [
    "rectangle",
    "rounded-rectangle",
    "ellipse",
    "triangle",
    "right-triangle",
    "diamond",
    "pentagon",
    "hexagon",
    "octagon",
    "star",
    "heart",
    "arrow-right",
    "arrow-left",
    "arrow-up",
    "arrow-down",
    "plus",
    "minus",
    "multiply",
    "divide",
  ];

  for (const type of knownShapes) {
    if (value === type || value.includes(type)) {
      return type;
    }
  }

  if (
    value.includes("ellipse") ||
    value.includes("oval") ||
    value.includes("circle")
  ) {
    return "ellipse";
  }
  return "rectangle";
};

const normalizeElement = (
  shape: Record<string, unknown>,
  index: number,
): FatPPTElement => {
  const elementType = inferElementType(shape);
  const styleRecord = isRecord(shape.style) ? shape.style : {};
  const fillRecord =
    readValue(styleRecord, ["fill", "background", "backgroundColor"]) ??
    readValue(shape, ["fill", "background", "backgroundColor"]);
  const lineRecord =
    readValue(styleRecord, ["line", "stroke", "border"]) ??
    readValue(shape, ["line", "stroke", "border"]);
  const fontSize = normalizeLength(
    readValue(styleRecord, ["fontSize", "font_size", "size"]) ??
      readValue(shape, ["fontSize", "font_size", "size"]),
    elementType === "text" ? 24 : 14,
  );
  const shadowRecord =
    readValue(styleRecord, ["shadow"]) ?? readValue(shape, ["shadow"]);

  return {
    id: toStringValue(readValue(shape, ["id", "shape_id"]), basic.uuid()),
    name: toStringValue(
      readValue(shape, ["name", "label"]),
      `Element ${index + 1}`,
    ),
    type: elementType,
    x: normalizeLength(readValue(shape, ["x", "left"]), 60 + index * 18),
    y: normalizeLength(readValue(shape, ["y", "top"]), 60 + index * 18),
    width: normalizeLength(readValue(shape, ["width", "w", "cx"]), 260),
    height: normalizeLength(readValue(shape, ["height", "h", "cy"]), 120),
    rotation: normalizeLength(readValue(shape, ["rotation", "rotate"]), 0),
    zIndex: normalizeLength(
      readValue(shape, ["zIndex", "z_index", "order"]),
      index,
    ),
    text: normalizeText(shape),
    src: toStringValue(readValue(shape, ["src", "url", "image", "dataUrl"])),
    alt: toStringValue(readValue(shape, ["alt", "description"])),
    shapeType: inferShapeType(shape),
    style: {
      color: normalizeColor(
        readValue(styleRecord, ["color", "fontColor", "font_color"]) ??
          readValue(shape, ["color", "fontColor", "font_color"]),
        "#1f1f1f",
      ),
      fontSize,
      fontWeight: toStringValue(
        readValue(styleRecord, ["fontWeight", "font_weight", "weight"]) ??
          readValue(shape, ["fontWeight", "font_weight", "weight"]),
        "normal",
      ) as React.CSSProperties["fontWeight"],
      fontFamily: toStringValue(
        readValue(styleRecord, ["fontFamily", "font_family", "fontName"]) ??
          readValue(shape, ["fontFamily", "font_family", "fontName"]),
        "inherit",
      ),
      textAlign: toStringValue(
        readValue(styleRecord, ["textAlign", "text_align", "align"]) ??
          readValue(shape, ["textAlign", "text_align", "align"]),
        "left",
      ) as React.CSSProperties["textAlign"],
      lineHeight:
        toFiniteNumber(
          readValue(styleRecord, ["lineHeight", "line_height"]) ??
            readValue(shape, ["lineHeight", "line_height"]),
        ) || 1.4,
      backgroundColor:
        elementType === "text"
          ? normalizeColor(
              readValue(styleRecord, ["backgroundColor"]) ??
                readValue(shape, ["backgroundColor"]),
              "transparent",
            )
          : undefined,
      borderRadius: normalizeLength(
        readValue(styleRecord, ["borderRadius", "radius"]) ??
          readValue(shape, ["borderRadius", "radius"]),
        inferShapeType(shape) === "ellipse" ? 9999 : 12,
      ),
      opacity:
        toFiniteNumber(
          readValue(styleRecord, ["opacity", "alpha"]) ??
            readValue(shape, ["opacity", "alpha"]),
        ) ?? 1,
      fill: normalizeColor(fillRecord, DEFAULT_THEME_COLOR),
      stroke: normalizeColor(lineRecord, "#d9d9d9"),
      strokeWidth: normalizeLength(
        isRecord(lineRecord)
          ? readValue(lineRecord, ["width", "strokeWidth"])
          : undefined,
        1,
      ),
      border: {
        color: normalizeColor(
          isRecord(lineRecord)
            ? readValue(lineRecord, ["color", "rgb"])
            : lineRecord,
          elementType === "text" ? "transparent" : "#d9d9d9",
        ),
        width: normalizeLength(
          isRecord(lineRecord)
            ? readValue(lineRecord, ["width", "strokeWidth"])
            : undefined,
          elementType === "text" ? 0 : 1,
        ),
        style: toStringValue(
          isRecord(lineRecord) ? readValue(lineRecord, ["style"]) : undefined,
          elementType === "image" ? "dashed" : "solid",
        ) as React.CSSProperties["borderStyle"],
      },
      shadow: isRecord(shadowRecord)
        ? {
            x: toFiniteNumber(shadowRecord.x) ?? 0,
            y: toFiniteNumber(shadowRecord.y) ?? 4,
            blur: toFiniteNumber(shadowRecord.blur) ?? 12,
            color: normalizeColor(shadowRecord.color, "rgba(15, 23, 42, 0.12)"),
          }
        : undefined,
    },
    animation: {
      type: normalizeAnimationType(
        readValue(shape, ["animation", "animationType"]),
      ),
      duration:
        toFiniteNumber(
          isRecord(readValue(shape, ["animationConfig"]))
            ? readValue(
                readValue(shape, ["animationConfig"]) as Record<
                  string,
                  unknown
                >,
                ["duration"],
              )
            : readValue(shape, ["animationDuration", "duration"]),
        ) || 0.6,
      delay:
        toFiniteNumber(
          isRecord(readValue(shape, ["animationConfig"]))
            ? readValue(
                readValue(shape, ["animationConfig"]) as Record<
                  string,
                  unknown
                >,
                ["delay"],
              )
            : readValue(shape, ["animationDelay", "delay"]),
        ) || 0,
    },
    locked: Boolean(readValue(shape, ["locked", "readonly"])),
  };
};

const normalizeSlide = (
  slide: Record<string, unknown>,
  index: number,
  docWidth?: unknown,
  docHeight?: unknown,
): FatPPTSlide => {
  const rawElements = readValue(slide, ["elements", "shapes", "items"]);
  const elements = Array.isArray(rawElements)
    ? rawElements
        .filter(isRecord)
        .map((item, itemIndex) => normalizeElement(item, itemIndex))
    : [];
  return {
    id: toStringValue(readValue(slide, ["id", "slide_id"]), basic.uuid()),
    title: toStringValue(
      readValue(slide, ["title", "name"]),
      `Slide ${index + 1}`,
    ),
    width: normalizeLength(
      readValue(slide, ["width", "cx"]) ?? docWidth,
      DEFAULT_SLIDE_WIDTH,
    ),
    height: normalizeLength(
      readValue(slide, ["height", "cy"]) ?? docHeight,
      DEFAULT_SLIDE_HEIGHT,
    ),
    backgroundColor: normalizeColor(
      readValue(slide, ["backgroundColor", "background", "bg"]),
      "#ffffff",
    ),
    notes: toStringValue(readValue(slide, ["notes", "speaker_notes"])),
    elements: elements.sort((left, right) => left.zIndex - right.zIndex),
  };
};

export const createDefaultElement = (
  type: FatPPTElementType,
  slideIndex = 0,
): FatPPTElement => {
  const offset = 60 + slideIndex * 12;
  if (type === "shape") {
    return {
      id: basic.uuid(),
      name: "Shape",
      type: "shape",
      x: offset,
      y: offset,
      width: 220,
      height: 120,
      rotation: 0,
      zIndex: Date.now(),
      shapeType: "rectangle",
      style: {
        fill: "#e6f4ff",
        stroke: "#1677ff",
        strokeWidth: 1,
        borderRadius: 18,
        opacity: 1,
        border: {
          color: "#1677ff",
          width: 1,
          style: "solid",
        },
      },
      animation: {
        type: "fade",
        duration: 0.5,
        delay: 0,
      },
    };
  }
  if (type === "image") {
    return {
      id: basic.uuid(),
      name: "Image",
      type: "image",
      x: offset,
      y: offset,
      width: 320,
      height: 180,
      rotation: 0,
      zIndex: Date.now(),
      src: "",
      alt: "",
      style: {
        borderRadius: 16,
        opacity: 1,
        border: {
          color: "#d9d9d9",
          width: 1,
          style: "dashed",
        },
      },
      animation: {
        type: "zoom",
        duration: 0.5,
        delay: 0,
      },
    };
  }
  return {
    id: basic.uuid(),
    name: "Text",
    type: "text",
    x: offset,
    y: offset,
    width: 320,
    height: 120,
    rotation: 0,
    zIndex: Date.now(),
    text: "双击编辑文本",
    style: {
      color: "#1f1f1f",
      fontSize: 28,
      fontWeight: 600,
      textAlign: "left",
      lineHeight: 1.4,
      backgroundColor: "transparent",
      borderRadius: 0,
      opacity: 1,
      border: {
        color: "transparent",
        width: 0,
        style: "solid",
      },
    },
    animation: {
      type: "slide-up",
      duration: 0.6,
      delay: 0,
    },
  };
};

export const createDefaultSlide = (slideIndex = 0): FatPPTSlide => {
  return {
    id: basic.uuid(),
    title: `Slide ${slideIndex + 1}`,
    width: DEFAULT_SLIDE_WIDTH,
    height: DEFAULT_SLIDE_HEIGHT,
    backgroundColor: "#ffffff",
    elements: [createDefaultElement("text", slideIndex)],
  };
};

export const createDefaultDocument = (): FatPPTDocument => {
  return {
    id: basic.uuid(),
    title: "FatPPT",
    themeColor: DEFAULT_THEME_COLOR,
    slides: [createDefaultSlide(0)],
  };
};

export const normalizeFatPPTDocument = (
  input: FatPPTProps["document"],
): FatPPTDocument => {
  if (!input) {
    return createDefaultDocument();
  }
  let raw: unknown = input;
  if (typeof input === "string") {
    try {
      raw = JSON.parse(input);
    } catch (error) {
      return createDefaultDocument();
    }
  }
  if (!isRecord(raw)) {
    return createDefaultDocument();
  }

  const docWidth =
    readValue(raw, [
      "width",
      "cx",
      "slideWidth",
      "slide_width",
      "slideSize_cx",
    ]) ??
    (isRecord(readValue(raw, ["pageSize", "page_size", "size"]))
      ? readValue(
          readValue(raw, ["pageSize", "page_size", "size"]) as Record<
            string,
            unknown
          >,
          ["width", "cx"],
        )
      : undefined);
  const docHeight =
    readValue(raw, [
      "height",
      "cy",
      "slideHeight",
      "slide_height",
      "slideSize_cy",
    ]) ??
    (isRecord(readValue(raw, ["pageSize", "page_size", "size"]))
      ? readValue(
          readValue(raw, ["pageSize", "page_size", "size"]) as Record<
            string,
            unknown
          >,
          ["height", "cy"],
        )
      : undefined);

  const rawSlides = readValue(raw, ["slides", "pages"]);
  const slides = Array.isArray(rawSlides)
    ? rawSlides
        .filter(isRecord)
        .map((slide, index) =>
          normalizeSlide(slide, index, docWidth, docHeight),
        )
    : [];
  return {
    id: toStringValue(readValue(raw, ["id", "documentId"]), basic.uuid()),
    title: toStringValue(readValue(raw, ["title", "name"]), "FatPPT"),
    themeColor: normalizeColor(
      readValue(raw, ["themeColor", "theme_color", "accentColor"]),
      DEFAULT_THEME_COLOR,
    ),
    slides: slides.length ? slides : [createDefaultSlide(0)],
  };
};

export const withSortedElements = (slide: FatPPTSlide): FatPPTSlide => {
  return {
    ...slide,
    elements: [...slide.elements].sort(
      (left, right) => left.zIndex - right.zIndex,
    ),
  };
};

export const clamp = (value: number, min: number, max: number) => {
  return Math.min(Math.max(value, min), max);
};
