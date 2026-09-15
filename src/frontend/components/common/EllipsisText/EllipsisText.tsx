/**
 * 超出容器宽度时截断，并可按需弹出完整内容
 *
 * @author AgentCode
 * @date 2026-09-12
 */
import React from "react";
import { Tooltip } from "antd";
import { ReactNode, useEffect, useRef, useState } from "react";
import styles from "./EllipsisText.less";
import classnames from "classnames";
import { TooltipPlacement } from "antd/es/tooltip";
import type { ActionType } from "@rc-component/trigger/lib/interface";
export interface EllipsisTextProps {
  value?: string;
  children?: ReactNode;
  ellipsisClassName?: string;
  placement?: TooltipPlacement;
  getPopupContainer?: (triggerNode: HTMLElement) => HTMLElement;
  title?: ReactNode;
  autoEllipsisTips?: boolean;
  resize?: ReactNode;
  noTip?: boolean;
}

// 单行溢出文本 - AgentCode
const EllipsisText = (props: EllipsisTextProps) => {
  const {
    title,
    value,
    children,
    getPopupContainer,
    ellipsisClassName,
    placement,
    autoEllipsisTips,
    resize,
    noTip,
  } = props;
  const [autoTips, setAutoTips] = useState(false);
  const target = useRef<HTMLDivElement | null>(null);

  // 通过比较内容宽度与容器宽度判断是否溢出（scrollWidth 含被裁剪部分）
  const detectOverflow = (): boolean => {
    const node = target.current;
    if (!node) {
      return false;
    }
    return node.scrollWidth - node.clientWidth > 1;
  };

  // 自动模式下：监听容器尺寸变化，实时重算溢出状态
  useEffect(() => {
    if (!autoEllipsisTips || !target.current || typeof ResizeObserver === "undefined") {
      return;
    }
    const node = target.current;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      // 等布局稳定后再检测
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setAutoTips(detectOverflow()));
    });
    observer.observe(node);
    setAutoTips(detectOverflow());
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [autoEllipsisTips, resize, value, children]);

  // 未溢出时禁用 hover 提示
  const trigger: ActionType[] = autoEllipsisTips && !autoTips ? [] : ["hover"];

  const content = (
    <div ref={target} className={classnames(styles.ellipsis, ellipsisClassName)}>
      {value || children}
    </div>
  );

  if (noTip) {
    return content;
  }
  return (
    <Tooltip
      trigger={trigger}
      placement={placement}
      title={title || value || children}
      getPopupContainer={getPopupContainer}
    >
      {content}
    </Tooltip>
  );
};

export default EllipsisText;
