import React, { useMemo, useRef } from "react";
import classNames from "classnames";
import styles from "./BlockMenus.less";
import { BlockMenuGroup } from "./components";
import { board } from "utils";
import { groupBy } from "lodash";
import { useI18n } from "hooks";
import { useSize, useSafeState } from "ahooks";
import { useAppSelector } from "reducers/store";
import { ActiveMenuType } from "enums";
import { subscribe } from "@/pluginSdk/registry";
const WIDGET_GROUP_DEFAULT_SORT = [
  "chart",
  "window",
  "layout",
  "ai",
  "data",
  "filter",
  "form",
  "office",
  "modal",
  "plugin",
  "other",
];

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
    return groupBy(menuItems, (item) => item.category);
  }, [i18n.locale, showPlugin, registryVersion]);

  const sortedCategories = useMemo(() => {
    return WIDGET_GROUP_DEFAULT_SORT.filter((category) => {
      return Array.isArray(menuGroups[category]) && menuGroups[category].length;
    });
  }, [menuGroups]);
  return (
    <div className={classNames(styles.container)} ref={ref}>
      {sortedCategories.map((category) => {
        return (
          <BlockMenuGroup
            key={category}
            category={category}
            menuItems={menuGroups[category]}
            containerWidth={containerSize?.width}
          />
        );
      })}
    </div>
  );
};

export default BlockMenus;
