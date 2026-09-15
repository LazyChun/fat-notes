/**
 * 选择器选项中的图标包装，选中时显示浅灰圆角背景，避免蓝底上看不清彩色图标
 *
 * @author AgentCode
 * @date 2026-09-12
 */
import React from "react";
import { Icon } from "components";
import { IconType } from "enums";
import styles from "./SelectOptionIcon.less";

interface SelectOptionIconProps {
  type: IconType;
  size?: number;
}

// 带图标选项的横向布局，保证下拉 portal 内也能垂直居中 - AgentCode
export const iconOptionItemClassName = styles.optionItem;

// 带图标 Select 关闭态高度锁定 32px - AgentCode
export const iconSelectClassName = styles.select;

// 选项图标，仅在下拉项选中时加浅灰圆角底 - AgentCode
const SelectOptionIcon: React.FC<SelectOptionIconProps> = ({
  type,
  size = 16,
}) => {
  return (
    <span className={styles.iconWrap}>
      <Icon type={type} size={size} />
    </span>
  );
};

export default SelectOptionIcon;
