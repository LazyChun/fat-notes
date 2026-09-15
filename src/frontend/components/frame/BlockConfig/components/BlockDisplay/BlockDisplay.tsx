import React, { useEffect, useMemo } from "react";
import styles from "./BlockDisplay.less";
import classNames from "classnames";
import { Block as FBlock } from "components";
import { basic } from "utils";
import { useDebounce } from "ahooks";

interface BlockDisplayProps {
  item: Blocksboard.BlockItem;
  // 是否占满所有区域
  fill?: boolean;
}

// 图表展示
const BlockDisplay = (props: BlockDisplayProps) => {
  const { item, fill } = props;
  const wrapId = useMemo(() => {
    return basic.uuid();
  }, []);
  // 抽屉打开瞬间各配置面板可能连环 dispatch 补全默认项，且预览图表
  // （uPlot 等）对每次渲染都会销毁重建；防抖合并为一次更新，避免卡顿
  const debouncedItem = useDebounce(item, { wait: 200 });
  // #region debug-point C:preview-render
  useEffect(() => {
    fetch("http://127.0.0.1:7777/event",{method:"POST",body:JSON.stringify({sessionId:"edit-drawer-lag",runId:"pre-fix",hypothesisId:"C",location:"BlockDisplay.tsx:debouncedItem",msg:"[DEBUG] preview block render",data:{blockId:debouncedItem?.id},ts:Date.now()})}).catch(()=>{});
  }, [debouncedItem]);
  // #endregion
  return (
    <div className={classNames(styles.container, { [styles.fill]: fill })}>
      <FBlock item={debouncedItem} boardId={item.boardId} inConfig wrapId={wrapId} rowHeight={16} />
    </div>
  );
};

export default BlockDisplay;
