import React from "react";
import { useFlowNode, useI18n } from "hooks";
import { FlowCollapse, FrameStyleEdit, BlockLine, ImageUrlUpload } from "../base";
import styles from "./DrawingBoardNodeEdit.less";

interface DrawingBoardNodeEditProps {}

const DrawingBoardNodeEdit: React.FC<DrawingBoardNodeEditProps> = () => {
  const { node, onUpdateNode } = useFlowNode<LogicFlow.DrawingBoardNode>();
  const i18n = useI18n();
  const tNode = node;

  return (
    <div className={styles.container}>
      <FlowCollapse
        title={i18n.text("block.flow.node.drawingBoard.image")}
        defaultExpand
      >
        <ImageUrlUpload
          value={tNode?.drawImage}
          onChange={(value) =>
            onUpdateNode({
              ...tNode,
              drawImage: value,
            } as LogicFlow.DrawingBoardNode)
          }
          tip={i18n.text("block.flow.node.drawingBoard.tip")}
        />
      </FlowCollapse>
      <BlockLine />
      <FrameStyleEdit<LogicFlow.DrawingBoardNode> showBgColor />
    </div>
  );
};

export default DrawingBoardNodeEdit;
