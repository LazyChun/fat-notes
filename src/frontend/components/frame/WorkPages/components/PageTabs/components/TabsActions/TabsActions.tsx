import React, { useContext } from "react";
import styles from "./TabsActions.less";
import classNames from "classnames";
import { AddBlock, MoreActions, RunAction } from "./components";
import { TimeSelector } from "components";
import { TimeContext } from "contexts";

interface TabsActionsProps {
  panel: WorkFrameState.SplitPanel;
}

// tabs操作栏
const TabsActions = (props: TabsActionsProps) => {
  const { panel } = props;
  const { startTime, endTime, relativeTime, onUpdateTime } =
    useContext(TimeContext);

  return (
    <div className={classNames(styles.container)}>
      <div></div>
      <div className={classNames(styles.rightButtons)}>
        <RunAction />
        <TimeSelector
          showRefresh={true}
          startTime={startTime}
          endTime={endTime}
          relativeTime={relativeTime}
          onUpdateTime={onUpdateTime}
        />
        <AddBlock />
        <MoreActions panel={panel} />
      </div>
    </div>
  );
};

export default TabsActions;
