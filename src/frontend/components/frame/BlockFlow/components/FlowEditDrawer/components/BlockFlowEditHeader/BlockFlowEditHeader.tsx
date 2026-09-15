import React, { ReactNode } from "react";
import styles from "./BlockFlowEditHeader.less";
import { Input, Space } from "antd";
import { Else, If, Then, When } from "react-if";
import { flow } from "utils";
import { useSafeState } from "ahooks";
import { ActionBtns, RunLogBtn } from "./components";
import { Icon } from "components";
import { IconType } from "enums";

interface BlockFlowEditHeaderProps {
  nodeInfo: LogicFlow.Node;
  icon?: ReactNode;
  color?: string;
  onDeleteNode?: (nodeId: string) => void;
  onUpdateNodeName?: (nodeId: string, name: string) => void;
  // 关闭抽屉
  onClose?: () => void;
  onShowLog?: (nodeId: string, runResult: any) => void;
  runResult?: any;
  flowStyle?: Block.FlowStyle;
}
const HOVER_BG = "rgba(0, 0, 0, 0.1)";
const BlockFlowEditHeader = (props: BlockFlowEditHeaderProps) => {
  const {
    nodeInfo,
    onDeleteNode,
    onUpdateNodeName,
    icon,
    color,
    onClose,
    onShowLog,
    runResult,
    flowStyle,
  } = props;

  const { name } = nodeInfo || {};
  const [nameEdit, setNameEdit] = useSafeState(false);
  const handleSave = (e: any) => {
    const value = e.target.value.trim();
    if (value && value !== name) {
      onUpdateNodeName?.(nodeInfo?.id, value);
    }
    setNameEdit(false);
  };

  const handleShowLog = (e: any) => {
    e.stopPropagation();
    onShowLog?.(nodeInfo?.id, runResult);
  };

  const logBtnColor = React.useMemo(() => {
    const runningStyle = flowStyle?.running || {
      cardBorderColor: "green",
      errorColor: "red",
    };
    return runResult?.status === "failed"
      ? runningStyle.errorColor
      : runningStyle.cardBorderColor;
  }, [runResult, flowStyle]);

  return (
    <div className={styles.container}>
      <div className={styles.left}>
        <div className={styles.icon} style={{ color: color || "#1890ff" }}>
          {icon}
        </div>
        <If condition={nameEdit}>
          <Then>
            <Input
              size="small"
              autoFocus
              defaultValue={name}
              onBlur={handleSave}
              onPressEnter={handleSave}
              onClick={(e) => e.stopPropagation()}
              style={{ background: "transparent" }}
            />
          </Then>
          <Else>
            <span
              className={styles.title}
              onDoubleClick={() => setNameEdit(true)}
            >
              {name}
            </span>
          </Else>
        </If>
      </div>
      <Space>
        <When condition={!!runResult}>
          <RunLogBtn color={logBtnColor} onClick={handleShowLog} />
        </When>
        <When condition={!flow.noActionsNode(nodeInfo?.type)}>
          <ActionBtns
            nodeInfo={nodeInfo}
            onDeleteNode={onDeleteNode}
            onRename={() => setNameEdit(true)}
          />
        </When>
        <Icon
          size={20}
          onClick={() => onClose?.()}
          button
          type={IconType.CLOSE}
          hoverBgColor={HOVER_BG}
        />
      </Space>
    </div>
  );
};

export default BlockFlowEditHeader;
