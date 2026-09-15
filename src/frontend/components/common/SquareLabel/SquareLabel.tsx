/**
 * 可点击的方形标签，用 data 属性驱动尺寸和选中态
 *
 * @author AgentCode
 * @date 2026-09-12
 */
import React from "react";
import { ReactNode } from "react";
import styles from "./SquareLabel.less";

interface SquareLabelProps {
  children?: ReactNode;
  selected?: boolean;
  size?: "small" | "medium" | "large";
  onSelect?: () => void;
}

const SIZE_METRICS: Record<
  NonNullable<SquareLabelProps["size"]>,
  { box: number; font: number }
> = {
  small: { box: 24, font: 12 },
  medium: { box: 32, font: 14 },
  large: { box: 40, font: 16 },
};

const SquareLabel = (props: SquareLabelProps) => {
  const { children, selected, onSelect, size = "medium" } = props;
  const metrics = SIZE_METRICS[size] ?? SIZE_METRICS.medium;
  return (
    <div
      className={styles.fatLabel}
      data-size={size}
      data-selected={selected === true}
      onClick={() => onSelect?.()}
      style={{
        minWidth: metrics.box,
        height: metrics.box,
        lineHeight: `${metrics.box}px`,
        fontSize: metrics.font,
      }}
    >
      {children}
    </div>
  );
};

export default SquareLabel;
