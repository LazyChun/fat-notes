/*
 * @Author: zhangchun
 * @Date: 2026-09-15 23:11:58
 * @Last Modified by:   zhangchun
 * @Last Modified time: 2026-09-15 23:11:58
 */
import React from "react";
import styles from "./Workbench.less";
import classnames from "classnames";
import {
  ActivityBar,
  Panel,
  PrimarySideBar,
  WorkPages,
  SecondarySideBar,
  AddBlockSidebar,
  DatabasePage,
  AiSettingsPage,
  UserSettingsPage,
  SettingsPage,
  AlertPage,
  FuncsPage,
  ExtensionsPage,
  CustomPage,
  FatChatPage,
  AssetsPage,
  RunPage,
} from "components";
import { ContentLayout } from "./components";
import { useAppSelector } from "reducers/store";
import { Switch, Case, Default } from "react-if";
import { ActiveMenuType } from "enums";
import { WorkbenchSlot, listPluginWorkbenchPages } from "components";
import { useMemo, useEffect, useState } from "react";
import { subscribe } from "@/pluginSdk/registry";

// 工作区
const Workbench = () => {
  // 当前激活的目录
  const activityMenuKey = useAppSelector(
    (state) => state.frame.activityMenuKey,
  );
  const isPluginActive = activityMenuKey?.startsWith("app:");
  const chatZoomedIn = useAppSelector((state) => state.frame.chatZoomedIn);
  const isBespokeActive = activityMenuKey?.startsWith("bespoke:");
  const bespokePageId = isBespokeActive
    ? (activityMenuKey as string).slice("bespoke:".length)
    : "";

  const [registryVersion, setRegistryVersion] = useState(0);
  useEffect(() => {
    const sub = subscribe(() => setRegistryVersion((v) => v + 1));
    return () => sub.dispose();
  }, []);

  const hasWorkbenchPage = useMemo(() => {
    if (!isBespokeActive || !bespokePageId) return false;
    const pages = listPluginWorkbenchPages();
    return pages.some((p) => p.id === bespokePageId);
  }, [isBespokeActive, bespokePageId, registryVersion]);

  return (
    <>
      <div className={classnames(styles.container)}>
        <ActivityBar leftPosition={true} />
        <ContentLayout>
          <PrimarySideBar />
          <Switch>
            <Case condition={chatZoomedIn}>
              <FatChatPage />
            </Case>
            <Case condition={activityMenuKey === ActiveMenuType.Database}>
              <DatabasePage />
            </Case>
            <Case condition={activityMenuKey === ActiveMenuType.AI}>
              <AiSettingsPage />
            </Case>
            <Case condition={activityMenuKey === ActiveMenuType.USER}>
              <UserSettingsPage />
            </Case>
            <Case condition={activityMenuKey === ActiveMenuType.SETTINGS}>
              <SettingsPage />
            </Case>
            <Case condition={activityMenuKey === ActiveMenuType.ALERT}>
              <AlertPage />
            </Case>
            <Case condition={activityMenuKey === ActiveMenuType.TOOLS}>
              <FuncsPage />
            </Case>
            <Case condition={activityMenuKey === ActiveMenuType.EXTENSION}>
              <ExtensionsPage />
            </Case>
            <Case condition={isPluginActive}>
              <CustomPage />
            </Case>
            <Case condition={isBespokeActive && hasWorkbenchPage}>
              <WorkbenchSlot pageId={bespokePageId} />
            </Case>
            <Case condition={activityMenuKey === ActiveMenuType.ASSET}>
              <AssetsPage />
            </Case>
            <Case condition={activityMenuKey === ActiveMenuType.RUN}>
              <RunPage />
            </Case>
            <Default>
              <WorkPages />
            </Default>
          </Switch>
          <Panel />
          <SecondarySideBar />
        </ContentLayout>
        <ActivityBar leftPosition={false} />
      </div>
    </>
  );
};

export default Workbench;
