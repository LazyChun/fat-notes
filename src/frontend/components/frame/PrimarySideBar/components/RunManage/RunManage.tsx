import React from "react";
import styles from "./RunManage.less";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { setActiveTab } from "reducers/run/runSlice";
import { Menu } from "antd";
import { RunManageHeader } from "./components";

type TabKey = "running" | "completed" | "scheduleRules";

const RunManage: React.FC = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const activeTab = useAppSelector((state) => state.run.activeTab);

  return (
    <div className={styles.container}>
      <RunManageHeader />
      <div className={styles.menu}>
        <Menu
          mode="inline"
          selectedKeys={[activeTab]}
          items={[
            {
              key: "running",
              label: i18n.text("run.tab.running"),
            },
            {
              key: "completed",
              label: i18n.text("run.tab.completed"),
            },
            {
              key: "scheduleRules",
              label: i18n.text("run.tab.scheduleRules"),
            },
          ]}
          onClick={(e) => dispatch(setActiveTab(e.key as TabKey))}
        />
      </div>
    </div>
  );
};

export default RunManage;
