import React from "react";
import styles from "./GradientLine.less";
import { color } from "utils";

interface GradientLineProps {
  // 渐变主题
  gradientType?: string;
  // 是否颜色翻转
  reverse?: boolean;
}

// 渐变选择线
const GradientLine = (props: GradientLineProps) => {
  const { gradientType = "blue", reverse = false } = props;
  const colorList = color.getGradientAutoColorList(gradientType, reverse);
  return (
    <div className={styles.container}>
      {colorList.map((color) => {
        return (
          <div
            key={color}
            className={styles.block}
            style={{ background: color }}
          ></div>
        );
      })}
    </div>
  );
};

export default GradientLine;
