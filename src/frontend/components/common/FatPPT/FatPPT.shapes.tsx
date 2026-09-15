import React from "react";
import { FatPPTShapeType } from "./FatPPT.types";

export const SHAPE_PATHS: Partial<Record<FatPPTShapeType, string>> = {
  triangle: "M 50 0 L 100 100 L 0 100 Z",
  "right-triangle": "M 0 0 L 100 100 L 0 100 Z",
  diamond: "M 50 0 L 100 50 L 50 100 L 0 50 Z",
  pentagon: "M 50 0 L 100 38 L 81 100 L 19 100 L 0 38 Z",
  hexagon: "M 25 0 L 75 0 L 100 50 L 75 100 L 25 100 L 0 50 Z",
  octagon: "M 30 0 L 70 0 L 100 30 L 100 70 L 70 100 L 30 100 L 0 70 L 0 30 Z",
  star: "M 50 0 L 61 35 L 98 35 L 68 57 L 79 91 L 50 70 L 21 91 L 32 57 L 2 35 L 39 35 Z",
  heart: "M 50 88 C 50 88 0 55 0 30 C 0 13 13 0 30 0 C 41 0 50 9 50 9 C 50 9 59 0 70 0 C 87 0 100 13 100 30 C 100 55 50 88 50 88 Z",
  "arrow-right": "M 0 30 L 60 30 L 60 10 L 100 50 L 60 90 L 60 70 L 0 70 Z",
  "arrow-left": "M 100 30 L 40 30 L 40 10 L 0 50 L 40 90 L 40 70 L 100 70 Z",
  "arrow-up": "M 30 100 L 30 40 L 10 40 L 50 0 L 90 40 L 70 40 L 70 100 Z",
  "arrow-down": "M 30 0 L 30 60 L 10 60 L 50 100 L 90 60 L 70 60 L 70 0 Z",
  plus: "M 35 0 L 65 0 L 65 35 L 100 35 L 100 65 L 65 65 L 65 100 L 35 100 L 35 65 L 0 65 L 0 35 L 35 35 Z",
  minus: "M 0 35 L 100 35 L 100 65 L 0 65 Z",
  multiply: "M 20 0 L 50 30 L 80 0 L 100 20 L 70 50 L 100 80 L 80 100 L 50 70 L 20 100 L 0 80 L 30 50 L 0 20 Z",
  divide: "M 0 45 L 100 45 L 100 55 L 0 55 Z M 50 15 A 10 10 0 1 0 50 15.1 Z M 50 85 A 10 10 0 1 0 50 85.1 Z",
};

interface ShapeIconProps {
  type: FatPPTShapeType;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  width?: string | number;
  height?: string | number;
  className?: string;
}

export const ShapeIcon: React.FC<ShapeIconProps> = ({
  type,
  fill = "currentColor",
  stroke = "currentColor",
  strokeWidth = 0,
  width = "100%",
  height = "100%",
  className,
}) => {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className={className}
      style={{ display: "block" }}
    >
      {type === "rectangle" ? (
        <rect x="0" y="0" width="100" height="100" fill={fill} stroke={stroke} strokeWidth={strokeWidth} vectorEffect="non-scaling-stroke" />
      ) : type === "rounded-rectangle" ? (
        <rect x="0" y="0" width="100" height="100" rx="16" ry="16" fill={fill} stroke={stroke} strokeWidth={strokeWidth} vectorEffect="non-scaling-stroke" />
      ) : type === "ellipse" ? (
        <ellipse cx="50" cy="50" rx="50" ry="50" fill={fill} stroke={stroke} strokeWidth={strokeWidth} vectorEffect="non-scaling-stroke" />
      ) : (
        <path d={SHAPE_PATHS[type] || ""} fill={fill} stroke={stroke} strokeWidth={strokeWidth} vectorEffect="non-scaling-stroke" />
      )}
    </svg>
  );
};
