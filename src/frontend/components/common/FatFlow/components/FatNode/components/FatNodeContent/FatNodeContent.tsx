import React from "react";
import styles from "./FatNodeContent.less";

interface FatNodeContentProps<T> {
  nodeInfo: any;
  i18n: I18nFn;
  // 卡片内容渲染
  renderNodeContent: (
    i18n: I18nFn,
    node: Draw.FlowNode,
    nodeInfo: T,
    onUpdateNodePos?: (
      nodeId: string,
      x: number,
      y: number,
      w: number,
      h: number
    ) => void
  ) => React.ReactNode;
  onUpdateNodePos?: (
    nodeId: string,
    x: number,
    y: number,
    w: number,
    h: number
  ) => void;
}

const FatNodeContent = <T,>(props: FatNodeContentProps<T>) => {
  const { renderNodeContent, nodeInfo, onUpdateNodePos, i18n } = props;
  return (
    <div className={styles.container}>
      {renderNodeContent?.(i18n, nodeInfo, nodeInfo, onUpdateNodePos)}
    </div>
  );
};

export default FatNodeContent;
