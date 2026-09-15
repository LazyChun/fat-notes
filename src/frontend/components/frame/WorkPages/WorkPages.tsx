import React from "react";
import classnames from "classnames";
import { Splitter } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { isEmpty } from "lodash";
import { EmptyHint, PanelContent } from "./components";
import styles from "./WorkPages.less";
import useInitFiles from "./useInitFiles";
import { BlockConfig, ActionsModal } from "components";

// 工作区间
const WorkPages = () => {
  const { splitPanels: panels } = useAppSelector((state) => state.workFrame);
  useInitFiles();
  return !isEmpty(panels) ? (
    <div className={classnames(styles.container)}>
      <Splitter>
        {panels.map((panel) => {
          return (
            <Splitter.Panel
              key={"panel_" + panel.id}
              className={classnames(styles.panel)}
            >
              <PanelContent panel={panel} />
            </Splitter.Panel>
          );
        })}
      </Splitter>
      <BlockConfig />
      <ActionsModal />
    </div>
  ) : (
    <EmptyHint />
  );
};

export default WorkPages;
