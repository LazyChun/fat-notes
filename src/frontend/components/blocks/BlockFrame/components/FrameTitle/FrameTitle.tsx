/*
 * @Author: zhangchun
 * @Date: 2026-09-15 22:55:55
 * @Last Modified by:   zhangchun
 * @Last Modified time: 2026-09-15 22:55:55
 */
import React, { useContext, useMemo } from "react";
import styles from "./FrameTitle.less";
import classNames from "classnames";
import { TitleActions } from "./components";
import { BlockContext } from "contexts";

interface FrameTitleProps {
  // 标题位置  left center right
  align?: string;
  // 组件数据
  item: Block.Item;
  // 是否是配置状态
  inConfig?: boolean;
  // 隐藏名称
  hideName?: boolean;
  // 是否可移动
  unmovable?: boolean;
}

// 框架头部标题
const FrameTitle = (props: FrameTitleProps) => {
  const { align = "center", item, inConfig, hideName, unmovable } = props;
  const titleAlign = item.commonOptions.titleAlign;
  const { draggableField, readonly } = useContext(BlockContext);
  // 拖动手柄 class 必须保持稳定：不要在 hover 操作按钮时切到 noDrag。
  // 否则 GridStack prepareDragDrop 重建时可能绑不到手柄；操作按钮通过 mousedown
  // stopPropagation 阻止拖拽即可。
  const dField = useMemo(() => {
    if (readonly || unmovable) {
      return "noDrag";
    }
    return draggableField || "draggableField";
  }, [draggableField, readonly, unmovable]);

  return (
    <div
      draggable={false}
      className={classNames(styles.container, dField, {
        [styles.alignLeft]: titleAlign === "left",
        [styles.alignRight]: titleAlign === "right",
        [styles.alignCenter]: titleAlign === "center",
        [styles.unmovable]: unmovable,
        [styles.readonly]: readonly,
      })}
    >
      <TitleActions
        title={item.title}
        align={align}
        inConfig={inConfig}
        item={item}
        hideName={hideName}
      />
    </div>
  );
};

export default FrameTitle;
