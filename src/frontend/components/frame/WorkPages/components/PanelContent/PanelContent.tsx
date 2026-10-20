import React from "react";
import styles from "./PanelContent.less";
import { FindBar, PageTabs } from "../";
import { BlocksBoard } from "components";
import { TimeContext } from "contexts";
import { useTime } from "hooks";
import { useAppSelector } from "reducers/store";

interface PanelContentProps {
  panel: WorkFrameState.SplitPanel;
}

// 分割面板内容
const PanelContent = (props: PanelContentProps) => {
  const { panel } = props;
  const { startTime, endTime, relativeTime, refreshTime, onUpdateTime } =
    useTime({});
  const activePanelId = useAppSelector((state) => state.workFrame.activePanelId);
  const isActivePanel = !activePanelId || activePanelId === panel.id;

  return (
    <TimeContext.Provider
      value={{ startTime, endTime, relativeTime, refreshTime, onUpdateTime }}
    >
      <div className={styles.container}>
        <PageTabs panel={panel} />
        <div className={styles.body}>
          <BlocksBoard panel={panel} />
          {isActivePanel && (
            <FindBar rootSelector={`[data-file-page="${panel.id}"]`} />
          )}
        </div>
      </div>
    </TimeContext.Provider>
  );
};

export default PanelContent;
