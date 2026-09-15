import React, { ReactNode } from "react";
import styles from "./AddFlowNodeSelector.less";
import { NodesPanel } from "./components";
import { FatPortal } from "components";

interface FlowMeta {
  id: string;
  name?: string;
  description?: string;
  version?: string;
  boardId?: string;
  blockId?: string;
  blockType?: string;
  flowType?: string;
}

interface AddFlowNodeExtra {
  flowMeta: FlowMeta;
  flow: LogicFlow.Flow;
}

interface AddFlowNodeSelectorProps {
  children: ReactNode;
  show: boolean;
  blockFlowId: string;
  pos?: UI.Position;
  flowPos?: UI.Position;
  triggerNode?: LogicFlow.Node;
  triggerDotId?: string;
  omitTypes?: string[];
  // 分类排序
  categoriesSort?: string[];
  // 是否是在flow节点下
  inFlowNode?: boolean;
  getPopupContainer?: (props: any) => HTMLElement;
  // 关闭弹框
  onClose: () => void;
  // 添加节点到流程图
  onAddNodeToFlow?: (
    type: string,
    mousePos: UI.Position,
    nodeId?: string,
    dotId?: string,
    extra?: AddFlowNodeExtra,
  ) => void;
}

// 添加节点node
const AddFlowNodeSelector = (props: AddFlowNodeSelectorProps) => {
  const {
    children,
    show,
    pos,
    getPopupContainer,
    triggerDotId,
    triggerNode,
    onClose,
    onAddNodeToFlow,
    blockFlowId,
    flowPos,
    inFlowNode,
    omitTypes,
    categoriesSort,
  } = props;
  return (
    <FatPortal
      show={show}
      selectedData={triggerNode}
      pos={pos}
      panelDeps={[pos, triggerNode, triggerDotId, flowPos]}
      safeDistance={0}
      getPopupContainer={getPopupContainer}
      wrapClassName={styles.wrapClass}
      renderPanel={(tNode) => (
        <NodesPanel
          blockFlowId={blockFlowId}
          pos={pos}
          flowPos={flowPos}
          triggerNode={tNode}
          triggerDotId={triggerDotId}
          onAddNodeToFlow={onAddNodeToFlow}
          categoriesSort={categoriesSort}
          omitTypes={(inFlowNode
            ? ["start", "end", "loop", "iteration"]
            : ["start", "end", "endLoop"]
          ).concat(omitTypes || [])}
        />
      )}
      onClose={onClose}
    >
      {children}
    </FatPortal>
  );
};

export default AddFlowNodeSelector;
