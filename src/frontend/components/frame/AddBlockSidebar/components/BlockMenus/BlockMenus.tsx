import React, { useMemo, useRef } from "react";
import classNames from "classnames";
import styles from "./BlockMenus.less";
import { BlockMenuGroup } from "./components";
import { board } from "utils";
import { useI18n } from "hooks";
import { useSize, useSafeState } from "ahooks";
import { useAppSelector } from "reducers/store";
import { ActiveMenuType } from "enums";
import { subscribe } from "@/pluginSdk/registry";
import { selectAppliedAddBarLayout } from "reducers/settings/componentConfSlice";
import { groupVisibleAddBarBlocks } from "@/utils/addBarLayout";

// 组件菜单
const BlockMenus = () => {
  // 国际化
  const i18n = useI18n();
  const addBlockContext = useAppSelector(
    (state) => state.blockEdit.addBlockContext,
  );
  const inEditTabs = useAppSelector((state) => state.board.inEditTabs);
  const activeCatalogKey = useAppSelector(
    (state) => state.extension.activeCatalogKey,
  );
  const activityMenuKey = useAppSelector(
    (state) => state.frame.activityMenuKey,
  );
  const isPluginEdit = String(activeCatalogKey || "").startsWith(
    "customPlugins.",
  );
  const showPlugin =
    (activityMenuKey === ActiveMenuType.EXTENSION && isPluginEdit) ||
    (!!addBlockContext?.boardId?.startsWith("plugin:") &&
      !!addBlockContext?.tabId &&
      inEditTabs.includes(addBlockContext.tabId));
  const appliedLayout = useAppSelector(selectAppliedAddBarLayout);
  const ref = useRef(null);
  const size = useSize(ref);
  const [containerSize, setContainerSize] = useSafeState<
    { width: number; height: number } | undefined
  >(undefined);
  const [registryVersion, setRegistryVersion] = useSafeState(0);

  React.useEffect(() => {
    setContainerSize(size);
  }, [size]);
  React.useEffect(() => {
    const sub = subscribe(() => setRegistryVersion((v) => v + 1));
    return () => sub.dispose();
  }, []);

  const menuGroups = useMemo(() => {
    const menuItems = board
      .getBlockTypes({ includePlugin: showPlugin })
      .map((item) => {
        return {
          ...item,
          // 插件类型 title 已本地化；内置类型按 i18n key 翻译
          name: board.getBlockTypeName(item.type, i18n.text),
        };
      });
    return groupVisibleAddBarBlocks(menuItems, appliedLayout);
  }, [appliedLayout, i18n.locale, showPlugin, registryVersion]);
  return (
    <div className={classNames(styles.container)} ref={ref}>
      {menuGroups.map((group) => {
        return (
          <BlockMenuGroup
            key={group.category}
            category={group.category}
            menuItems={group.items}
            containerWidth={containerSize?.width}
          />
        );
      })}
    </div>
  );
};

export default BlockMenus;
