import React, { useMemo } from "react";
import styles from "./CustomManage.less";
import classnames from "classnames";
import { useAppSelector } from "reducers/store";
import PluginBlockBox from "../../../../plugin/PluginBlockBox/PluginBlockBox";
import { useI18n } from "hooks";

interface CustomManageProps {}

// Plugin primary sidebar content
const CustomManage = (props: CustomManageProps) => {
  const i18n = useI18n();
  const activityMenuKey = useAppSelector(
    (state) => state.frame.activityMenuKey,
  );
  const activeApps = useAppSelector((state) => state.app.activeApps);

  // Extract plugin ID from activityMenuKey (pattern: "app:{pluginId}")
  const activePlugin = useMemo(() => {
    if (!activityMenuKey || !activityMenuKey.startsWith("app:")) return null;
    const pluginId = activityMenuKey.slice(4);
    return activeApps.find((app) => app.id === pluginId) || null;
  }, [activityMenuKey, activeApps]);

  if (!activePlugin || activePlugin.primarySidebarBlocks.length === 0) {
    return (
      <div className={classnames(styles.container, styles.empty)}>
        {i18n.text("common.plugin.noContent")}
      </div>
    );
  }

  return (
    <div className={classnames(styles.container)}>
      <PluginBlockBox
        blocks={activePlugin.primarySidebarBlocks}
        boardId={`sidebar_${activePlugin.id}`}
        minHeight={200}
      />
    </div>
  );
};

export default CustomManage;
