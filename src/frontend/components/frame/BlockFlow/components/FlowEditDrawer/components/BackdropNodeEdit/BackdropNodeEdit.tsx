import React from "react";
import { Switch, Slider } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FlowCollapse, FrameStyleEdit, BlockLine } from "../base";
import styles from "./BackdropNodeEdit.less";

interface BackdropNodeEditProps {}

const BackdropNodeEdit: React.FC<BackdropNodeEditProps> = () => {
  const { node, onUpdateNode } = useFlowNode<LogicFlow.BackdropNode>();
  const i18n = useI18n();
  const tNode = node;

  return (
    <div className={styles.container}>
      <FlowCollapse
        title={i18n.text("block.flow.node.backdrop.tip")}
        defaultExpand
      >
        <div className={styles.tip}>
          {i18n.text("block.flow.node.backdrop.tip.content")}
        </div>
      </FlowCollapse>
      <FlowCollapse
        title={i18n.text("block.flow.node.annotation.style")}
        defaultExpand
      >
        <div className={styles.styleRow}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.common.hideTitle")}
          </span>
          <Switch
            size="small"
            checked={tNode?.hideTitle ?? true}
            onChange={(checked) =>
              onUpdateNode({ ...tNode, hideTitle: checked })
            }
          />
        </div>
        <div className={styles.styleRow}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.common.bgOpacity")}
          </span>
          <Slider
            style={{ width: 120 }}
            min={0}
            max={100}
            value={tNode?.bgOpacity ?? 60}
            onChange={(value: number | null) =>
              onUpdateNode({
                ...tNode,
                bgOpacity: value ?? 100,
              } as LogicFlow.BackdropNode)
            }
          />
        </div>
      </FlowCollapse>
      <BlockLine />
      <FrameStyleEdit<LogicFlow.BackdropNode> showBgImage showBgColor />
    </div>
  );
};

export default BackdropNodeEdit;
