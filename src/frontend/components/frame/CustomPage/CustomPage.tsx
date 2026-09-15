import React, { useMemo } from "react";
import styles from "./CustomPage.less";
import classnames from "classnames";
import { useAppSelector } from "reducers/store";
import PluginBlockBox from "../../plugin/PluginBlockBox/PluginBlockBox";
import { useI18n } from "hooks";

// Plugin main panel page
const CustomPage = () => {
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

  if (!activePlugin) {
    return (
      <div className={classnames(styles.container, styles.empty)}>
        {i18n.text("common.plugin.noContent")}
      </div>
    );
  }

  const blocks = activePlugin.mainPanelBlocks;

  return (
    <div className={classnames(styles.container)}>
      <PluginBlockBox
        blocks={blocks}
        boardId={`mainPanel_${activePlugin.id}`}
        minHeight={300}
      />
    </div>
  );
};

export default CustomPage;
