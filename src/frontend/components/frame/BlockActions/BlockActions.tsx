import { useSafeState } from "ahooks";
import React, { ReactNode, useContext } from "react";
import { createPortal } from "react-dom";
import { MenusPanel } from "./components";
import { BlockActionsContext, BlockContext } from "contexts";

interface BlockActionsProps {
  children: ReactNode;
  bConfig: Block.Item;
  // 是否在配置页中
  inConfig?: boolean;
  chartId: string;
}

// 事件Popover
const BlockActions = (props: BlockActionsProps) => {
  const { children, bConfig, inConfig, chartId } = props;
  const [actionState, setActionState] = useSafeState<Action.OpenSelected>({
    visible: false,
    posX: 0,
    posY: 0,
    blockW: 0,
    blockH: 0,
  });
  const { wrapId } = useContext(BlockContext);
  const show = actionState?.visible && !inConfig;
  const ele = wrapId ? document.getElementById(wrapId) : null;
  const handleClose = () => {
    setActionState({ ...actionState, visible: false, posX: 0, posY: 0 });
  };
  // 事件dom
  const actionsDom = () => {
    return (
      <div>
        <MenusPanel bConfig={bConfig} chartId={chartId} />
      </div>
    );
  };
  return (
    <BlockActionsContext.Provider
      value={{
        actionState,
        cBlock: bConfig,
        setActionState,
        onClose: handleClose,
      }}
    >
      {children}
      {show && ele ? createPortal(actionsDom(), ele) : <></>}
    </BlockActionsContext.Provider>
  );
};

export default BlockActions;
