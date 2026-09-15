import React from "react";
import { FatForm } from "components";
import { DisplayCollapse } from "../../Common";
import { useI18n } from "hooks";
import {
  RunningLineStyle,
  RunningLineAnimation,
  RunningCardStyle,
  RunningErrorColor,
} from "./components";
import styles from "./FlowRunningStyleDisplay.less";

interface FlowRunningStyleDisplayProps {
  runningStyleConf: Block.FlowRunningStyle;
  onUpdateRunningStyle: (newStyle: Block.FlowRunningStyle) => void;
}

// Flow图运行时样式配置
const FlowRunningStyleDisplay = (props: FlowRunningStyleDisplayProps) => {
  const { runningStyleConf, onUpdateRunningStyle } = props;
  const i18n = useI18n();
  // 更新样式
  const handleUpdate = (newStyle: Block.FlowRunningStyle) => {
    onUpdateRunningStyle(newStyle);
  };

  return (
    <DisplayCollapse
      title={i18n.text("block.flow.flowRunningStyle.title")}
      defaultExpand={false}
    >
      <FatForm className={styles.container}>
        <RunningLineStyle
          runningStyle={runningStyleConf}
          onUpdateRunningStyle={handleUpdate}
        />
        <RunningLineAnimation
          runningStyle={runningStyleConf}
          onUpdateRunningStyle={handleUpdate}
        />
        <RunningCardStyle
          runningStyle={runningStyleConf}
          onUpdateRunningStyle={handleUpdate}
        />
        <RunningErrorColor
          runningStyle={runningStyleConf}
          onUpdateRunningStyle={handleUpdate}
        />
      </FatForm>
    </DisplayCollapse>
  );
};

export default FlowRunningStyleDisplay;
