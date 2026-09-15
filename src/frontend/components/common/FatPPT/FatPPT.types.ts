import React from "react";

export type FatPPTMode = "edit" | "present";
export type FatPPTElementType = "text" | "shape" | "image";
export type FatPPTShapeType =
  | "rectangle"
  | "rounded-rectangle"
  | "ellipse"
  | "triangle"
  | "right-triangle"
  | "diamond"
  | "pentagon"
  | "hexagon"
  | "octagon"
  | "star"
  | "heart"
  | "arrow-right"
  | "arrow-left"
  | "arrow-up"
  | "arrow-down"
  | "plus"
  | "minus"
  | "multiply"
  | "divide";
export type FatPPTAnimationType =
  | "none"
  | "fade"
  | "slide-left"
  | "slide-up"
  | "zoom";

export interface FatPPTAnimation {
  type: FatPPTAnimationType;
  duration: number;
  delay: number;
}

export interface FatPPTBorderStyle {
  color?: string;
  width?: number;
  style?: React.CSSProperties["borderStyle"];
}

export interface FatPPTShadowStyle {
  x?: number;
  y?: number;
  blur?: number;
  color?: string;
}

export interface FatPPTElementStyle {
  color?: string;
  fontSize?: number;
  fontWeight?: React.CSSProperties["fontWeight"];
  fontFamily?: string;
  textAlign?: React.CSSProperties["textAlign"];
  lineHeight?: number;
  backgroundColor?: string;
  borderRadius?: number;
  opacity?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  border?: FatPPTBorderStyle;
  shadow?: FatPPTShadowStyle;
}

export interface FatPPTElement {
  id: string;
  name: string;
  type: FatPPTElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  text?: string;
  src?: string;
  alt?: string;
  shapeType?: FatPPTShapeType;
  style: FatPPTElementStyle;
  animation: FatPPTAnimation;
  locked?: boolean;
}

export interface FatPPTSlide {
  id: string;
  title: string;
  width: number;
  height: number;
  backgroundColor: string;
  notes?: string;
  elements: FatPPTElement[];
}

export interface FatPPTDocument {
  id: string;
  title: string;
  themeColor: string;
  slides: FatPPTSlide[];
}

export interface FatPPTProps {
  document?: FatPPTDocument | string | Record<string, unknown>;
  mode?: FatPPTMode;
  className?: string;
  style?: React.CSSProperties;
  height?: number | string;
  readonly?: boolean;
  showSidebar?: boolean;
  showProperties?: boolean;
  defaultActiveSlideIndex?: number;
  activeSlideIndex?: number;
  onActiveSlideChange?: (index: number) => void;
  onDocumentChange?: (document: FatPPTDocument) => void;
  onModeChange?: (mode: FatPPTMode) => void;
}
