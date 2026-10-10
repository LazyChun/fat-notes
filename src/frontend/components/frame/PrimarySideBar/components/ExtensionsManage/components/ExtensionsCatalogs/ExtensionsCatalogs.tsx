import React from "react";
import styles from "./ExtensionsCatalogs.less";
import classnames from "classnames";
import { LevelTree } from "components";
import { useI18n } from "hooks";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  bumpCollectionsRevision,
  setActiveCatalogKey,
} from "reducers/extension/extensionSlice";
import {
  CreateCollectionButton,
  CreatePluginButton,
  CreateMcpToolButton,
  CreateSkillButton,
  CreateMcpServerButton,
  CollectionCatalogItemMenu,
  PluginCatalogItemMenu,
  SkillCatalogItemMenu,
  SkillEditModal,
  type CustomCollectionItem,
  type CustomMcpToolItem,
  type CustomMcpServerItem,
  type CustomPluginItem,
  type CustomSkillItem,
} from "./components";

type TreeKey =
  | "fathub"
  | "fathub.plugins"
  | "fathub.funcs"
  | "fathub.workflows"
  | "fathub.bespokePlugins"
  | "fathub.skills"
  | "fathub.mcpTool"
  | "fathub.mcpServer"
  | "fathub.collections"
  | "myCollections"
  | `myCollections.${string}`
  | "myFuncs"
  | "myWorkflows"
  | "customPlugins"
  | `customPlugins.${string}`
  | "customSkills"
  | `customSkills.${string}`
  | "customMcpTools"
  | `customMcpTools.${string}`
  | "customMcpServers"
  | `customMcpServers.${string}`
  | "customBespokePlugins";

type ExtensionsTreeNode = FatNode.DataNode & {
  id: string;
  key: TreeKey;
  children?: ExtensionsTreeNode[];
};

interface ExtensionsCatalogItemProps {
  titleId?: string;
  title?: React.ReactNode;
  right?: React.ReactNode;
}

const ExtensionsCatalogItem = (props: ExtensionsCatalogItemProps) => {
  const { titleId, title, right } = props;
  const i18n = useI18n();
  const displayTitle = titleId ? i18n.text(titleId) : title;
  const titleText = titleId ? i18n.text(titleId) : undefined;
  return (
    <div className={styles.item}>
      <div title={titleText} className={styles.itemName}>
        {displayTitle}
      </div>
      {!!right && <div className={styles.itemRight}>{right}</div>}
    </div>
  );
};

const ExtensionsCatalogs: React.FC = () => {
  const dispatch = useAppDispatch();
  const activeKey = useAppSelector(
    (state) => state.extension.activeCatalogKey,
  ) as TreeKey;

  const [expandedKeys, setExpandedKeys] = useState<string[]>([
    "fathub",
    "myCollections",
    "customPlugins",
    "customSkills",
    "customMcpTools",
    "customMcpServers",
  ]);
  const [collections, setCollections] = useState<CustomCollectionItem[]>([]);
  const collectionsRevision = useAppSelector(
    (state) => state.extension.collectionsRevision,
  );
  const [customPlugins, setCustomPlugins] = useState<CustomPluginItem[]>([]);
  const [customSkills, setCustomSkills] = useState<CustomSkillItem[]>([]);
  const [customMcpTools, setCustomMcpTools] = useState<
    Array<{ id: string; name: string }>
  >([]);
  const [customMcpServers, setCustomMcpServers] = useState<
    Array<{ id: string; name: string; description: string | null }>
  >([]);
  const [editingSkill, setEditingSkill] = useState<CustomSkillItem | null>(
    null,
  );

  useEffect(() => {
    (async () => {
      const resp = await $.get<
        Array<{ id?: string; name?: string; description?: string | null }>
      >("app/extension/listCollections");
      if (!resp.isOk) return;
      const list = Array.isArray(resp.data) ? resp.data : [];
      setCollections(
        list
          .map((it) => ({
            id: String(it.id || "").trim(),
            name: String(it.name || "").trim(),
            description: it.description ?? null,
          }))
          .filter((it) => !!it.id && !!it.name),
      );
    })();
  }, [collectionsRevision]);

  useEffect(() => {
    (async () => {
      const resp = await $.get<
        Array<{ id?: string; name?: string; description?: string | null }>
      >("app/extension/listPlugins");
      if (!resp.isOk) return;
      const list = Array.isArray(resp.data) ? resp.data : [];
      setCustomPlugins(
        list
          .map((it) => ({
            id: String(it.id || "").trim(),
            name: String(it.name || "").trim(),
            description: it.description ?? null,
          }))
          .filter((it) => !!it.id && !!it.name),
      );
    })();
  }, []);

  useEffect(() => {
    (async () => {
      const resp = await $.get<
        Array<{ id?: string; name?: string; description?: string | null }>
      >("app/extension/listMcpServers");
      if (!resp.isOk) return;
      const list = Array.isArray(resp.data) ? resp.data : [];
      setCustomMcpServers(
        list
          .map((it) => ({
            id: String(it.id || "").trim(),
            name: String(it.name || "").trim(),
            description: it.description ?? null,
          }))
          .filter((it) => !!it.id && !!it.name),
      );
    })();
  }, []);

  useEffect(() => {
    (async () => {
      const resp = await $.get<
        Array<{ id?: string; name?: string; description?: string | null }>
      >("app/extension/listSkills");
      if (!resp.isOk) return;
      const list = Array.isArray(resp.data) ? resp.data : [];
      setCustomSkills(
        list
          .map((it) => ({
            id: String(it.id || "").trim(),
            name: String(it.name || "").trim(),
            description: it.description ?? null,
          }))
          .filter((it) => !!it.id && !!it.name),
      );
    })();
  }, []);

  useEffect(() => {
    (async () => {
      const resp = await $.get<
        Array<{ id?: string; name?: string; description?: string | null }>
      >("app/extension/listMcpTools");
      if (!resp.isOk) return;
      const list = Array.isArray(resp.data) ? resp.data : [];
      setCustomMcpTools(
        list
          .map((it) => ({
            id: String(it.id || "").trim(),
            name: String(it.name || "").trim(),
          }))
          .filter((it) => !!it.id && !!it.name),
      );
    })();
  }, []);

  const handleCollectionCreated = useCallback(
    (item: CustomCollectionItem) => {
      if (!item.id || !item.name) return;
      setExpandedKeys((prev) =>
        prev.includes("myCollections") ? prev : prev.concat("myCollections"),
      );
      dispatch(setActiveCatalogKey(`myCollections.${item.id}`));
      dispatch(bumpCollectionsRevision({}));
    },
    [dispatch],
  );

  const handleCollectionDeleted = useCallback(
    (collectionId: string) => {
      const cid = String(collectionId || "").trim();
      if (!cid) return;
      if (activeKey === `myCollections.${cid}`) {
        dispatch(setActiveCatalogKey("fathub.collections"));
      }
      dispatch(bumpCollectionsRevision({}));
    },
    [activeKey, dispatch],
  );

  const handlePluginCreated = useCallback(
    (item: CustomPluginItem) => {
      if (!item.id || !item.name) return;
      setCustomPlugins((prev) => {
        return [item].concat(prev.filter((p) => p.id !== item.id));
      });
      setExpandedKeys((prev) =>
        prev.includes("customPlugins") ? prev : prev.concat("customPlugins"),
      );
      dispatch(setActiveCatalogKey(`customPlugins.${item.id}`));
    },
    [dispatch],
  );

  const handleSkillCreated = useCallback(
    (item: CustomSkillItem) => {
      if (!item.id || !item.name) return;
      setCustomSkills((prev) => {
        return [item].concat(prev.filter((p) => p.id !== item.id));
      });
      setExpandedKeys((prev) =>
        prev.includes("customSkills") ? prev : prev.concat("customSkills"),
      );
      dispatch(setActiveCatalogKey(`customSkills.${item.id}`));
    },
    [dispatch],
  );

  const handleSkillUpdated = useCallback((item: CustomSkillItem) => {
    if (!item.id || !item.name) return;
    setCustomSkills((prev) => {
      const next = prev.map((it) => (it.id === item.id ? item : it));
      if (next.some((it) => it.id === item.id)) return next;
      return [item].concat(prev);
    });
  }, []);

  const handleSkillDeleted = useCallback(
    (skillId: string) => {
      const sid = String(skillId || "").trim();
      if (!sid) return;
      setCustomSkills((prev) => prev.filter((it) => it.id !== sid));
      if (activeKey === `customSkills.${sid}`) {
        dispatch(setActiveCatalogKey("customSkills"));
      }
    },
    [activeKey, dispatch],
  );

  const handlePluginDeleted = useCallback(
    (pluginId: string) => {
      const pid = String(pluginId || "").trim();
      if (!pid) return;
      setCustomPlugins((prev) => prev.filter((it) => it.id !== pid));
      if (activeKey === `customPlugins.${pid}`) {
        dispatch(setActiveCatalogKey("customPlugins"));
      }
    },
    [activeKey, dispatch],
  );

  const handleMcpToolCreated = useCallback(
    (item: CustomMcpToolItem) => {
      if (!item.id || !item.name) return;
      setCustomMcpTools((prev) => {
        return [{ id: item.id, name: item.name }].concat(
          prev.filter((p) => p.id !== item.id),
        );
      });
      setExpandedKeys((prev) =>
        prev.includes("customMcpTools") ? prev : prev.concat("customMcpTools"),
      );
      dispatch(setActiveCatalogKey(`customMcpTools.${item.id}`));
    },
    [dispatch],
  );

  const handleMcpServerCreated = useCallback(
    (item: CustomMcpServerItem) => {
      if (!item.id || !item.name) return;
      setCustomMcpServers((prev) =>
        [item].concat(prev.filter((p) => p.id !== item.id)),
      );
      setExpandedKeys((prev) =>
        prev.includes("customMcpServers")
          ? prev
          : prev.concat("customMcpServers"),
      );
      dispatch(setActiveCatalogKey(`customMcpServers.${item.id}`));
    },
    [dispatch],
  );

  const makeNode = (
    key: TreeKey,
    title: React.ReactNode,
    children?: ExtensionsTreeNode[],
  ): ExtensionsTreeNode => {
    return {
      id: key,
      key,
      title,
      children,
    };
  };

  const treeData = useMemo<ExtensionsTreeNode[]>(() => {
    return [
      makeNode(
        "fathub",
        <ExtensionsCatalogItem titleId="extensions.catalog.fatHub" />,
        [
          makeNode(
            "fathub.plugins",
            <ExtensionsCatalogItem titleId="extensions.catalog.fatHub.plugins" />,
          ),
          makeNode(
            "fathub.funcs",
            <ExtensionsCatalogItem titleId="extensions.catalog.fatHub.funcs" />,
          ),
          makeNode(
            "fathub.workflows",
            <ExtensionsCatalogItem titleId="extensions.catalog.fatHub.workflows" />,
          ),
          makeNode(
            "fathub.bespokePlugins",
            <ExtensionsCatalogItem titleId="extensions.catalog.fatHub.bespokePlugins" />,
          ),
          makeNode(
            "fathub.skills",
            <ExtensionsCatalogItem titleId="extensions.catalog.fatHub.skills" />,
          ),
          makeNode(
            "fathub.mcpTool",
            <ExtensionsCatalogItem titleId="extensions.catalog.fatHub.mcpTools" />,
          ),
          makeNode(
            "fathub.mcpServer",
            <ExtensionsCatalogItem titleId="extensions.catalog.fatHub.mcpServers" />,
          ),
          makeNode(
            "fathub.collections",
            <ExtensionsCatalogItem titleId="extensions.catalog.fatHub.collections" />,
          ),
        ],
      ),
      makeNode(
        "myFuncs",
        <ExtensionsCatalogItem titleId="extensions.catalog.myFuncs" />,
      ),
      makeNode(
        "myWorkflows",
        <ExtensionsCatalogItem titleId="extensions.catalog.myWorkflows" />,
      ),
      makeNode(
        "customPlugins",
        <ExtensionsCatalogItem
          titleId="extensions.catalog.customPlugins"
          right={<CreatePluginButton onCreated={handlePluginCreated} />}
        />,
        customPlugins.map((it) =>
          makeNode(
            `customPlugins.${it.id}`,
            <PluginCatalogItemMenu item={it} onDeleted={handlePluginDeleted}>
              <ExtensionsCatalogItem title={it.name} />
            </PluginCatalogItemMenu>,
          ),
        ),
      ),
      makeNode(
        "customSkills",
        <ExtensionsCatalogItem
          titleId="extensions.catalog.customSkills"
          right={<CreateSkillButton onCreated={handleSkillCreated} />}
        />,
        customSkills.map((it) =>
          makeNode(
            `customSkills.${it.id}`,
            <SkillCatalogItemMenu
              item={it}
              onEdit={setEditingSkill}
              onDeleted={handleSkillDeleted}
            >
              <ExtensionsCatalogItem title={it.name} />
            </SkillCatalogItemMenu>,
          ),
        ),
      ),
      makeNode(
        "customMcpTools",
        <ExtensionsCatalogItem
          titleId="extensions.catalog.customMcpTools"
          right={<CreateMcpToolButton onCreated={handleMcpToolCreated} />}
        />,
        customMcpTools.map((it) =>
          makeNode(
            `customMcpTools.${it.id}`,
            <ExtensionsCatalogItem title={it.name} />,
          ),
        ),
      ),
      makeNode(
        "customMcpServers",
        <ExtensionsCatalogItem
          titleId="extensions.catalog.customMcpServers"
          right={<CreateMcpServerButton onCreated={handleMcpServerCreated} />}
        />,
        customMcpServers.map((it) =>
          makeNode(
            `customMcpServers.${it.id}`,
            <ExtensionsCatalogItem title={it.name} />,
          ),
        ),
      ),
      makeNode(
        "customBespokePlugins",
        <ExtensionsCatalogItem titleId="extensions.catalog.customBespokePlugins" />,
      ),
      makeNode(
        "myCollections",
        <ExtensionsCatalogItem
          titleId="extensions.catalog.myCollections"
          right={<CreateCollectionButton onCreated={handleCollectionCreated} />}
        />,
        collections.map((it) =>
          makeNode(
            `myCollections.${it.id}`,
            <CollectionCatalogItemMenu
              item={it}
              onDeleted={handleCollectionDeleted}
            >
              <ExtensionsCatalogItem title={it.name} />
            </CollectionCatalogItemMenu>,
          ),
        ),
      ),
    ];
  }, [
    collections,
    customPlugins,
    customSkills,
    customMcpTools,
    customMcpServers,
    handleCollectionCreated,
    handleCollectionDeleted,
    handlePluginCreated,
    handlePluginDeleted,
    handleSkillCreated,
    handleSkillDeleted,
    handleMcpToolCreated,
    handleMcpServerCreated,
  ]);

  return (
    <div className={classnames(styles.container)}>
      <LevelTree
        expandedKeys={expandedKeys}
        activeKey={activeKey}
        treeData={treeData}
        onSelect={(keys) => {
          const key = keys?.[0] as TreeKey | undefined;
          if (!key) return;
          if (
            key === "fathub" ||
            key === "myCollections" ||
            key === "customPlugins" ||
            key === "customSkills" ||
            key === "customMcpTools" ||
            key === "customMcpServers"
          )
            return;
          dispatch(setActiveCatalogKey(key));
        }}
        onExpand={(keys) => {
          setExpandedKeys(keys as string[]);
        }}
      />
      <SkillEditModal
        open={!!editingSkill}
        item={editingSkill}
        onCancel={() => setEditingSkill(null)}
        onUpdated={handleSkillUpdated}
      />
    </div>
  );
};

export default ExtensionsCatalogs;
