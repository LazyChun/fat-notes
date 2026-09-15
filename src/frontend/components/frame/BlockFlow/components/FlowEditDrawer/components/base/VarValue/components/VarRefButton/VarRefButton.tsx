import React, { useMemo, useContext } from "react";
import styles from "./VarRefButton.less";
import { Button, ButtonProps, Space } from "antd";
import { FlowIcon } from "../../../";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { omit } from "lodash";
import { BlockContext } from "contexts";
import { useAppSelector } from "reducers/store";
import { useI18n } from "hooks";
import { ALARM_VAR_TYPE, getAlarmVarName } from "../../../alarmVars";

interface VarRefButtonProps extends ButtonProps {
  varRef: LogicFlow.VarRef;
  onClick: () => void;
  preNodes: LogicFlow.Node[];
  onClear: () => void;
}

const VarRefButton = (props: VarRefButtonProps) => {
  const { varRef, onClick, preNodes, onClear } = props;
  const { boardId } = useContext(BlockContext);
  const boards = useAppSelector((state) => state.board.boards);
  const i18n = useI18n();

  const [selectedNode, outParam] = useMemo(() => {
    if (varRef.varType === ALARM_VAR_TYPE) {
      // 告警变量：构造伪节点用于展示（告警变量 - 告警标题）
      const pseudoNode = {
        id: ALARM_VAR_TYPE,
        name: i18n.text("common.var.type.alarm"),
        type: ALARM_VAR_TYPE,
      };
      const pseudoParam = {
        id: varRef.paramId,
        name: getAlarmVarName(i18n, varRef.paramId) || varRef.paramId,
      };
      return [pseudoNode, pseudoParam];
    }

    if (varRef.varType === "linkage") {
      const currentBoard = boards?.find((b) => b.id === boardId);
      const allBlocks = currentBoard?.blocks || [];
      const sourceBlock = allBlocks.find((w) => w.id === varRef.nodeId);
      if (sourceBlock) {
        // Construct a pseudo-node for display
        const pseudoNode = {
          id: sourceBlock.id,
          name:
            sourceBlock.title ||
            sourceBlock.defaultTitle ||
            i18n.text("common.var.type.linkage"),
          type: "linkage",
        };
        const pseudoParam = {
          id: varRef.paramId,
          name: varRef.paramId, // In linkage, paramId is the dimension name
        };
        return [pseudoNode, pseudoParam];
      }
    }

    const sNode = preNodes.find((item) => item.id === varRef.nodeId);
    const outParam = sNode?.outParams?.find((p) => p.id === varRef.paramId);
    return [sNode, outParam];
  }, [varRef, preNodes, boards, boardId, i18n.locale]);

  const tipTxt = useMemo(() => {
    return (selectedNode?.name || "--") + "-" + (outParam?.name || "--");
  }, [selectedNode, outParam]);

  return (
    <Button
      {...omit(props, ["varRef", "onClick", "preNodes", "onClear"])}
      onClick={() => onClick()}
      className={styles.container}
    >
      <div className={styles.content}>
        <Space style={{ flex: 1 }}>
          <Tip text={tipTxt}>
            <div
              style={{
                display: "flex",
                gap: "4px",
                alignItems: "center",
              }}
            >
              {selectedNode?.type === "linkage" ? (
                <Icon size={14} type={IconType.CIRCUIT_BOARD} />
              ) : selectedNode?.type === ALARM_VAR_TYPE ? (
                <Icon size={14} type={IconType.BELL} />
              ) : (
                <FlowIcon nodeType={selectedNode?.type} />
              )}
              <div className={styles.textWrap}>
                <span className={styles.varName}>
                  {selectedNode?.name || "--"}
                </span>
                <span className={styles.splitDot}>-</span>
                <span>{outParam?.name || "--"}</span>
              </div>
            </div>
          </Tip>
        </Space>
        <Icon
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onClear();
          }}
          size={14}
          button
          type={IconType.CLOSE}
        />
      </div>
    </Button>
  );
};

export default VarRefButton;
