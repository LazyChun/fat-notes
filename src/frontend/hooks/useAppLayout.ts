/*
 * @Author: lazychun
 * @Date: 2026-09-15 01:32:31
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 01:32:31
 */
import { useAppSelector } from "reducers/store";
import { useEffect, useMemo, useState } from "react";
import {
  getPluginActivityBarItem,
  getBespokePrimarySidebarView,
  getPrimarySidebarView,
} from "components";
import { subscribe } from "@/pluginSdk/registry";

const useAppLayout = () => {
  let hidePrimarySideBar = false;
  const frameState = useAppSelector((state) => state.frame);
  const { layoutShowPrimarySidebar: showPrimarySidebar, chatZoomedIn } =
    frameState;
  // 当前激活的菜单
  const activityMenuKey = useAppSelector(
    (state) => state.frame.activityMenuKey,
  );

  const activeApps = useAppSelector((state) => state.app.activeApps);

  const isPluginActive = activityMenuKey?.startsWith("app:");
  const isBespokeActive = activityMenuKey?.startsWith("bespoke:");
  const [registryVersion, setRegistryVersion] = useState(0);
  useEffect(() => {
    const sub = subscribe(() => setRegistryVersion((v) => v + 1));
    return () => sub.dispose();
  }, []);
  // Check if active plugin has primarySidebarBlocks
  const activePluginHasBlocks = useMemo(() => {
    if (!isPluginActive || !activityMenuKey) return false;
    const pluginId = activityMenuKey.slice(4);
    const plugin = activeApps.find((app) => app.id === pluginId);
    return !!plugin && plugin.primarySidebarBlocks?.length > 0;
  }, [isPluginActive, activityMenuKey, activeApps]);

  const activeBespokeHasPrimarySidebar = useMemo(() => {
    if (!isBespokeActive || !activityMenuKey) return false;
    const contributionId = activityMenuKey.slice("bespoke:".length);
    if (!contributionId) return false;
    const activityItem = getPluginActivityBarItem(contributionId);
    const explicitViewId = activityItem?.item.primarySidebarViewId || "";
    if (explicitViewId) {
      return !!getPrimarySidebarView(explicitViewId);
    }
    if (activityItem?.pluginId) {
      return !!getBespokePrimarySidebarView(activityItem.pluginId);
    }
    return false;
  }, [isBespokeActive, activityMenuKey, registryVersion]);

  // Don't render PrimarySideBar if plugin is active but has no widgets
  if (isPluginActive && !activePluginHasBlocks) {
    hidePrimarySideBar = true;
  }
  if (isBespokeActive && !activeBespokeHasPrimarySidebar) {
    hidePrimarySideBar = true;
  }
  const layoutShowPrimarySidebar = useMemo(() => {
    return showPrimarySidebar && !hidePrimarySideBar;
  }, [showPrimarySidebar, hidePrimarySideBar]);
  return {
    layoutShowPrimarySidebar: chatZoomedIn ? false : layoutShowPrimarySidebar,
  };
};

export default useAppLayout;
