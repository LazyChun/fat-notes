import React, { CSSProperties, useMemo } from "react";
import styles from "./FatNodeHeader.less";
import { color as colorUtils, flow, fatStyle } from "utils";
import { ActionBtns, RunLogBtn } from "./components";
import { Else, If, Then, When } from "react-if";
import { useSafeState } from "ahooks";
import { Input } from "antd";

interface FatNodeHeaderProps {
  nodeInfo: Draw.FlowNode;
  actionsClazzName: string;
  flowStyleConf: Block.FlowStyle;
  i18n: { locale: string; text: (key: string) => string };
  onDeleteNode?: (nodeId: string) => void;
  onUpdateNodeName?: (nodeId: string, name: string) => void;
  isRunning?: boolean;
  onShowLog?: (nodeId: string, runResult: any) => void;
  runResult?: any;
}

const FatNodeHeader = (props: FatNodeHeaderProps) => {
  const {
    nodeInfo,
    actionsClazzName,
    i18n,
    onDeleteNode,
    onUpdateNodeName,
    flowStyleConf,
    isRunning,
    onShowLog,
    runResult,
  } = props;
  const { color = "#1890ff", icon, name } = nodeInfo;
  const card = flowStyleConf.card;
  const [nameEdit, setNameEdit] = useSafeState(false);
  const bgColor = useMemo(() => {
    return colorUtils.createGradientBg(color);
  }, [color]);

  const handleSave = (e: any) => {
    const value = e.target.value.trim();
    if (value && value !== name) {
      onUpdateNodeName?.(nodeInfo.id, value);
    }
    setNameEdit(false);
  };

  const borderRadius = useMemo(() => {
    // 圆角配置
    let boarderRadius: CSSProperties = {};
    if (card.radius) {
      const radius = fatStyle.getRadiuValues(card?.radius, 10);
      const bTopLeftRadius = radius.topLeft - 2 + "px";
      const bTopRightRadius = radius.topRight - 2 + "px";
      const bBottomLeftRadius = radius.bottomLeft - 2 + "px";
      const bBottomRightRadius = radius.bottomRight - 2 + "px";
      boarderRadius = {
        borderTopLeftRadius: bTopLeftRadius,
        borderTopRightRadius: bTopRightRadius,
        borderBottomLeftRadius: bBottomLeftRadius,
        borderBottomRightRadius: bBottomRightRadius,
      };
    }
    return boarderRadius;
  }, [card]);

  const handleShowLog = (e: any) => {
    e.stopPropagation();
    onShowLog?.(nodeInfo.id, runResult);
  };

  const logBtnColor = useMemo(() => {
    const runningStyle = flowStyleConf?.running || {
      cardBorderColor: "green",
      errorColor: "red",
    };
    return runResult?.status === "failed"
      ? runningStyle.errorColor
      : runningStyle.cardBorderColor;
  }, [runResult, flowStyleConf]);

  return (
    <div
      className={styles.container}
      style={{
        background: bgColor,
        borderTopLeftRadius: borderRadius.borderTopLeftRadius,
        borderTopRightRadius: borderRadius.borderTopRightRadius,
      }}
    >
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
              onDoubleClick={() => !isRunning && setNameEdit(true)}
            >
              {name}
            </span>
          </Else>
        </If>
      </div>
      <When condition={!flow.noActionsNode(nodeInfo.type) && !isRunning}>
        <ActionBtns
          i18n={i18n}
          clazzName={actionsClazzName}
          nodeInfo={nodeInfo}
          onDeleteNode={onDeleteNode}
          onRename={() => setNameEdit(true)}
        />
      </When>
      <When condition={!!runResult}>
        <RunLogBtn i18n={i18n} color={logBtnColor} onClick={handleShowLog} />
      </When>
    </div>
  );
};

export default FatNodeHeader;
