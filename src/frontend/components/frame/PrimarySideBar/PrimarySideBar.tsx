import React, { useEffect, useMemo, useState } from "react";
import styles from "./PrimarySideBar.less";
import classnames from "classnames";
import {
  FilesManage,
  SearchManage,
  CustomManage,
  DatabasesManage,
  AiManage,
  UserManage,
  SettingsManage,
  AlertManage,
  FuncsManage,
  ExtensionsManage,
  AssetManage,
  RunManage,
} from "./components";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { ActiveMenuType } from "enums";
import { Switch, Case } from "react-if";
import { subscribe } from "@/pluginSdk/registry";
import {
  getPrimarySidebarView,
  getBespokePrimarySidebarView,
  getPluginActivityBarItem,
  PrimarySidebarSlot,
} from "components";

// 主栏目
const PrimarySideBar = () => {
  // 当前激活的菜单
  const activityMenuKey = useAppSelector(
    (state) => state.frame.activityMenuKey,
  );
  const isPluginActive = activityMenuKey?.startsWith("app:");
  const isBespokeActive = activityMenuKey?.startsWith("bespoke:");
  const [registryVersion, setRegistryVersion] = useState(0);
  useEffect(() => {
    const sub = subscribe(() => setRegistryVersion((v) => v + 1));
    return () => sub.dispose();
  }, []);
  const bespokeContributionId = isBespokeActive
    ? (activityMenuKey as string).slice("bespoke:".length)
    : "";
  const bespokeActivityItem = isBespokeActive
    ? getPluginActivityBarItem(bespokeContributionId)
    : undefined;
  const bespokeViewId = useMemo(() => {
    const explicitViewId = bespokeActivityItem?.item.primarySidebarViewId || "";
    const fallbackViewId = bespokeActivityItem?.pluginId
      ? getBespokePrimarySidebarView(bespokeActivityItem.pluginId)?.id || ""
      : "";
    return getPrimarySidebarView(explicitViewId)
      ? explicitViewId
      : fallbackViewId;
  }, [bespokeActivityItem, registryVersion]);
  return (
    <div className={classnames(styles.container)}>
      <Switch>
        <Case condition={activityMenuKey === ActiveMenuType.Files}>
          <FilesManage />
        </Case>
        <Case condition={activityMenuKey === ActiveMenuType.Search}>
          <SearchManage />
        </Case>
        <Case condition={activityMenuKey === ActiveMenuType.Database}>
          <DatabasesManage />
        </Case>
        <Case condition={activityMenuKey === ActiveMenuType.AI}>
          <AiManage />
        </Case>
        <Case condition={activityMenuKey === ActiveMenuType.USER}>
          <UserManage />
        </Case>
        <Case condition={activityMenuKey === ActiveMenuType.ALERT}>
          <AlertManage />
        </Case>
        <Case condition={activityMenuKey === ActiveMenuType.SETTINGS}>
          <SettingsManage />
        </Case>
        <Case condition={activityMenuKey === ActiveMenuType.EXTENSION}>
          <ExtensionsManage />
        </Case>
        <Case condition={activityMenuKey === ActiveMenuType.TOOLS}>
          <FuncsManage />
        </Case>
        <Case condition={activityMenuKey === ActiveMenuType.ASSET}>
          <AssetManage />
        </Case>
        <Case condition={activityMenuKey === ActiveMenuType.RUN}>
          <RunManage />
        </Case>
        <Case condition={isPluginActive}>
          <CustomManage />
        </Case>
        <Case condition={isBespokeActive}>
          <PrimarySidebarSlot viewId={bespokeViewId} />
        </Case>
      </Switch>
    </div>
  );
};

export default PrimarySideBar;
