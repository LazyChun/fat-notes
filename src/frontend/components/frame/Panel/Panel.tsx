import styles from "./Panel.less";
import React, { useEffect, useMemo, useState } from "react";
import classnames from "classnames";
import { ErrorBoundary } from "react-error-boundary";
import { useAppSelector, useAppDispatch } from "reducers/store";
import PluginBlockBox from "../../plugin/PluginBlockBox/PluginBlockBox";
import { Terminal, Output } from "components";
import { useI18n } from "hooks";
import { listPluginPanelTabs } from "../../plugin/PluginSlot/PluginSlot";
import { subscribe } from "@/pluginSdk/registry";
import { PanelRightActions } from "./components";
import { onActivePanelTab } from "reducers/frame/frameSlice";

interface PanelTabItem {
  id: string;
  title: string | React.ReactNode;
  type: "terminal" | "app" | "brepokePlugin" | "output" | string;
  render: () => React.ReactNode;
  sortIndex: number;
}

const Panel = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const activityMenuKey = useAppSelector(
    (state) => state.frame.activityMenuKey,
  );
  const activeApps = useAppSelector((state) => state.app.activeApps);
  const terminalSessions = useAppSelector((state) => state.terminal.sessions);
  const activePanelTabId = useAppSelector(
    (state) => state.frame.activePanelTabId,
  );

  // Subscribe to plugin registry updates so bespoke panel tabs refresh.
  const [regVer, setRegVer] = useState(0);
  useEffect(() => {
    const d = subscribe(() => setRegVer((x) => x + 1));
    return () => d.dispose();
  }, []);

  const activePlugin = useMemo(() => {
    if (!activityMenuKey || !activityMenuKey.startsWith("app:")) return null;
    const pluginId = activityMenuKey.slice(4);
    return activeApps.find((app) => app.id === pluginId) || null;
  }, [activityMenuKey, activeApps]);

  const blocks = activePlugin?.secondaryPanelBlocks || [];
  const hasTerminal = terminalSessions.length > 0;
  const hasPluginBlocks = !!activePlugin && blocks.length > 0;

  const tabs: PanelTabItem[] = useMemo(() => {
    const list: PanelTabItem[] = [];
    if (hasTerminal) {
      list.push({
        id: "__terminal",
        type: "terminal",
        title: i18n.text("common.header.menu.terminal"),
        render: () => <Terminal />,
        sortIndex: 5,
      });
    }
    // Output is a fixed tab that aggregates host console logs and each
    // bespoke plugin's backend stdout / stderr into a VSCode-style panel.
    list.push({
      id: "__output",
      type: "output",
      title: i18n.text("panel.output.title"),
      render: () => <Output />,
      sortIndex: 0,
    });
    if (hasPluginBlocks && activePlugin) {
      list.push({
        id: `__plugin_${activePlugin.id}`,
        type: "app",
        title: activePlugin.name || activePlugin.id,
        render: () => (
          <PluginBlockBox
            blocks={blocks}
            boardId={`secondaryPanel_${activePlugin.id}`}
            minHeight={150}
          />
        ),
        sortIndex: 10,
      });
    }
    const bespoke = listPluginPanelTabs();
    for (const t of bespoke) {
      list.push({
        id: t.id,
        title: t.title,
        type: "brepokePlugin",
        render: () => t.render(),
        sortIndex: t.sortIndex ?? 10,
      });
    }
    return list.sort((a, b) => a.sortIndex - b.sortIndex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasTerminal, hasPluginBlocks, activePlugin, blocks, regVer, i18n]);

  useEffect(() => {
    if (tabs.length === 0) {
      if (activePanelTabId) {
        dispatch(onActivePanelTab(""));
      }
      return;
    }
    if (!activePanelTabId || !tabs.some((t) => t.id === activePanelTabId)) {
      dispatch(onActivePanelTab(tabs[0].id));
    }
  }, [tabs, activePanelTabId, dispatch]);

  if (tabs.length === 0) return null;

  const active = tabs.find((t) => t.id === activePanelTabId) || tabs[0];

  return (
    <div className={classnames(styles.container)}>
      <div className={styles.tabsHeader}>
        <div className={styles.tabsList}>
          {tabs.map((t) => (
            <div
              key={t.id}
              className={classnames(styles.tab, {
                [styles.active]: t.id === active.id,
              })}
              onClick={() => dispatch(onActivePanelTab(t.id))}
            >
              {t.title}
            </div>
          ))}
        </div>
        <PanelRightActions
          activeId={activePanelTabId}
          panelType={active.type}
          hasTerminal={hasTerminal}
        />
      </div>
      <div className={styles.body}>
        <ErrorBoundary
          fallbackRender={({ error }) => (
            <div className={styles.error}>
              Error: {String(error?.message || error)}
            </div>
          )}
        >
          {active.render()}
        </ErrorBoundary>
      </div>
    </div>
  );
};

export default Panel;
