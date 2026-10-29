import React, { useMemo } from "react";
import { LevelTree } from "components";
import styles from "./SettingsCatalogs.less";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  setActiveCatalogKey,
  setExpandedKeys,
} from "reducers/settings/systemDataSlice";
import { SettingsCatalogItem } from "./components";
import {
  getAllSettingsPagesWithPluginId,
  subscribe,
} from "@/pluginSdk/registry";
import type { SettingsPageDef } from "@/pluginSdk/types";

type TreeKey = string;

type SettingsTreeNode = FatNode.DataNode & {
  id: string;
  key: TreeKey;
  children?: SettingsTreeNode[];
};

const SettingsCatalogs: React.FC = () => {
  const dispatch = useAppDispatch();
  const expandedKeys = useAppSelector((s) => s.systemData.expandedKeys);
  const activeKey = useAppSelector((s) => s.systemData.activeCatalogKey);

  const [pluginPages, setPluginPages] = React.useState<
    Array<{ pluginId: string; def: SettingsPageDef }>
  >([]);

  React.useEffect(() => {
    const update = () => {
      setPluginPages(getAllSettingsPagesWithPluginId());
    };
    update();
    const sub = subscribe(update);
    return () => sub.dispose();
  }, []);

  const makeNode = (
    key: TreeKey,
    titleId: string,
    children?: SettingsTreeNode[],
  ): SettingsTreeNode => {
    return {
      id: key,
      key,
      title: <SettingsCatalogItem titleId={titleId} />,
      children,
    };
  };

  const treeData = useMemo<SettingsTreeNode[]>(() => {
    const nodes: SettingsTreeNode[] = [
      makeNode("basic", "settings.catalog.basic", [
        makeNode("basic.serverPort", "settings.catalog.basic.serverPort"),
        makeNode("basic.language", "settings.catalog.basic.language"),
        makeNode("basic.colors", "settings.catalog.basic.colors"),
        makeNode(
          "basic.componentStyle",
          "settings.catalog.basic.componentStyle",
        ),
        makeNode("basic.bigScreen", "settings.catalog.basic.bigScreen"),
        makeNode("basic.fileExport", "settings.catalog.basic.fileExport"),
      ]),
      makeNode("systemData", "settings.catalog.systemData", [
        makeNode("systemData.variables", "settings.catalog.systemData.vars"),
        makeNode("systemData.tags", "settings.catalog.systemData.tags"),
        makeNode("systemData.members", "settings.catalog.systemData.members"),
        makeNode(
          "systemData.i18nTexts",
          "settings.catalog.systemData.i18nTexts",
        ),
      ]),
      makeNode("components", "settings.catalog.components", [
        makeNode(
          "components.validateRules",
          "settings.catalog.components.validateRules",
        ),
        makeNode("components.icons", "settings.catalog.components.icons"),
        makeNode("components.addBar", "settings.catalog.components.addBar"),
      ]),
    ];

    if (pluginPages.length > 0) {
      const pluginChildren = pluginPages.map((p) => ({
        id: `plugin.${p.def.id}`,
        key: `plugin.${p.def.id}`,
        title: <div className={styles.pluginTitle}>{p.def.title}</div>,
      }));

      nodes.push({
        id: "advancedPlugins",
        key: "advancedPlugins",
        title: <div className={styles.pluginTitle}>高级插件</div>,
        children: pluginChildren,
      });
    }

    return nodes;
  }, [pluginPages]);

  return (
    <div className={styles.container}>
      <LevelTree
        expandedKeys={expandedKeys}
        activeKey={activeKey}
        treeData={treeData}
        onSelect={(keys) => {
          const key = keys?.[0] as TreeKey | undefined;
          if (
            key === "basic.serverPort" ||
            key === "basic.language" ||
            key === "basic.colors" ||
            key === "basic.componentStyle" ||
            key === "basic.bigScreen" ||
            key === "basic.fileExport" ||
            key === "systemData.variables" ||
            key === "systemData.tags" ||
            key === "systemData.members" ||
            key === "systemData.i18nTexts" ||
            key === "components.validateRules" ||
            key === "components.icons" ||
            key === "components.addBar" ||
            key?.startsWith("plugin.")
          ) {
            dispatch(setActiveCatalogKey(key));
          }
        }}
        onExpand={(keys) => {
          dispatch(setExpandedKeys(keys as string[]));
        }}
      />
    </div>
  );
};

export default SettingsCatalogs;
