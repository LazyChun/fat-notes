import React from "react";
import styles from "./PanelContent.less";
import { PageTabs } from "../";
import { BlocksBoard } from "components";
import { Switch, Case } from "react-if";
import { TimeContext } from "contexts";
import { useTime } from "hooks";

interface PanelContentProps {
  panel: WorkFrameState.SplitPanel;
}

// 分割面板内容
const PanelContent = (props: PanelContentProps) => {
  const { panel } = props;
  const { startTime, endTime, relativeTime, refreshTime, onUpdateTime } =
    useTime({});
  return (
    <TimeContext.Provider
      value={{ startTime, endTime, relativeTime, refreshTime, onUpdateTime }}
    >
      <div className={styles.container}>
        <PageTabs panel={panel} />
        <BlocksBoard panel={panel} />
      </div>
    </TimeContext.Provider>
  );
};

export default PanelContent;
