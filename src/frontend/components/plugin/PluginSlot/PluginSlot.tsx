/*
 * Host-side rendering slots for bespoke plugin contributions.
 *
 * Slots subscribe to the plugin contribution registry and render every
 * contribution registered for the given slot. An ErrorBoundary wraps each
 * contribution so a misbehaving plugin cannot crash the host.
 */
import React, { useEffect, useMemo, useState } from "react";
import classnames from "classnames";
import styles from "./PluginSlot.less";
import { ErrorBoundary } from "react-error-boundary";
import {
  getActivityBarItems,
  getActivityBarItemWithPluginId,
  getActivityBarItemsWithPluginId,
  getAllBlockTypes,
  getFooterItems,
  getPanelTabs,
  getPluginPrimarySidebarView,
  getPrimarySidebarView as getRegistryPrimarySidebarView,
  getRegKey,
  getRoutePages,
  getBlockType,
  getWorkbenchPages,
  subscribe,
} from "@/pluginSdk/registry";
import type {
  ActivityBarItemDef,
  BlockActionShowParams,
  FooterItemDef,
  PanelTabDef,
  RoutePageDef,
  SidebarViewDef,
  BlockTypeDef,
  WorkbenchPageDef,
} from "@/pluginSdk/types";
import { isEqual } from "lodash";
import { TimeContext } from "contexts";
import { useBlockQueryTime, useBoardVariables, useDbs } from "hooks";
import { useAppSelector } from "reducers/store";
import { block } from "utils";
import BlockFrame from "../../blocks/BlockFrame/BlockFrame";
import BlockActions from "../../frame/BlockActions/BlockActions";
import useBlockAction from "../../../hooks/useBlockAction";
import { MissingPluginBlock } from "./components";

export type PluginSlotKind =
  | "activityBar"
  | "primarySidebar"
  | "panelTabs"
  | "footer"
  | "route"
  | "blockType";

interface BaseProps {
  className?: string;
}

function useRegistryVersion(): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    const d = subscribe(() => setV((x) => x + 1));
    return () => d.dispose();
  }, []);
  return v;
}

function Fallback({ error }: { error: Error }): React.ReactElement {
  return (
    <div className={styles["plugin-slot-error"]}>
      Plugin error: {String(error?.message || error)}
    </div>
  );
}

/* ---------------- Activity Bar ---------------- */
interface ActivityBarSlotProps extends BaseProps {
  /** Called when a plugin activity bar icon is clicked. */
  onSelect?: (item: ActivityBarItemDef) => void;
  renderItem: (item: ActivityBarItemDef, pluginId: string) => React.ReactNode;
}

const ActivityBarSlot: React.FC<ActivityBarSlotProps> = (props) => {
  const { className, renderItem } = props;
  const v = useRegistryVersion();
  const itemsWithPluginId = useMemo(
    () => getActivityBarItemsWithPluginId(),
    [v],
  );
  if (itemsWithPluginId.length === 0) return null;
  return (
    <div className={classnames(styles["plugin-slot-activity-bar"], className)}>
      {itemsWithPluginId.map(({ item, pluginId }) => (
        <ErrorBoundary
          key={getRegKey(item) || item.id}
          FallbackComponent={Fallback}
        >
          {renderItem(item, pluginId)}
        </ErrorBoundary>
      ))}
    </div>
  );
};

/* ---------------- Primary Sidebar View ---------------- */
interface PrimarySidebarSlotProps extends BaseProps {
  viewId: string;
}

const PrimarySidebarSlot: React.FC<PrimarySidebarSlotProps> = (props) => {
  const { className, viewId } = props;
  const v = useRegistryVersion();
  const view: SidebarViewDef | undefined = useMemo(
    () => getPrimarySidebarView(viewId),
    [v, viewId],
  );
  if (!view) return null;
  return (
    <div
      className={classnames(styles["plugin-slot-primary-sidebar"], className)}
    >
      <ErrorBoundary
        key={getRegKey(view) || view.id}
        FallbackComponent={Fallback}
      >
        {view.render()}
      </ErrorBoundary>
    </div>
  );
};

/* ---------------- Panel Tabs ---------------- */
interface PanelTabsSlotProps extends BaseProps {
  /** Call back whenever tab list changes so parent may select the first tab. */
  onTabsChange?: (tabs: PanelTabDef[]) => void;
  activeTabId?: string;
}

const PanelTabsSlot: React.FC<PanelTabsSlotProps> = (props) => {
  const { className, activeTabId, onTabsChange } = props;
  const v = useRegistryVersion();
  const tabs = useMemo(() => getPanelTabs(), [v]);
  useEffect(() => {
    onTabsChange?.(tabs);
  }, [tabs, onTabsChange]);
  if (tabs.length === 0) return null;
  const active = tabs.find((t) => t.id === activeTabId) || tabs[0];
  return (
    <div className={classnames(styles["plugin-slot-panel-tabs"], className)}>
      <div className={styles["plugin-slot-panel-tab-content"]}>
        <ErrorBoundary
          key={getRegKey(active) || active.id}
          FallbackComponent={Fallback}
        >
          {active.render()}
        </ErrorBoundary>
      </div>
    </div>
  );
};

/* ---------------- Footer ---------------- */
interface FooterSlotProps extends BaseProps {
  align?: "left" | "right";
}

const FooterSlot: React.FC<FooterSlotProps> = (props) => {
  const { className, align } = props;
  const v = useRegistryVersion();
  const items = useMemo(
    () => getFooterItems().filter((i) => (align ? i.align === align : true)),
    [v, align],
  );
  if (items.length === 0) return null;
  return (
    <div
      className={classnames(
        styles["plugin-slot-footer"],
        align && styles[`plugin-slot-footer-${align}`],
        className,
      )}
    >
      {items.map((it: FooterItemDef) => (
        <ErrorBoundary
          key={getRegKey(it) || it.id}
          FallbackComponent={Fallback}
        >
          <span className={styles["plugin-slot-footer-item"]}>
            {it.render()}
          </span>
        </ErrorBoundary>
      ))}
    </div>
  );
};

/* ---------------- Route ---------------- */
interface RouteSlotProps extends BaseProps {
  path: string;
}

const RouteSlot: React.FC<RouteSlotProps> = (props) => {
  const { className, path } = props;
  const v = useRegistryVersion();
  const page: RoutePageDef | undefined = useMemo(
    () => getRoutePages().find((p) => p.path === path),
    [v, path],
  );
  if (!page) return null;
  return (
    <div className={classnames(styles["plugin-slot-route"], className)}>
      <ErrorBoundary
        key={getRegKey(page) || page.path}
        FallbackComponent={Fallback}
      >
        {page.render()}
      </ErrorBoundary>
    </div>
  );
};

/* ---------------- Workbench Pages ---------------- */
interface WorkbenchSlotProps extends BaseProps {
  pageId: string;
}

const WorkbenchSlot: React.FC<WorkbenchSlotProps> = (props) => {
  const { className, pageId } = props;
  const v = useRegistryVersion();
  const page: WorkbenchPageDef | undefined = useMemo(
    () => getWorkbenchPages().find((p) => p.id === pageId),
    [v, pageId],
  );
  if (!page) return null;
  return (
    <div className={classnames(styles["plugin-slot-workbench"], className)}>
      <ErrorBoundary
        key={getRegKey(page) || page.id}
        FallbackComponent={Fallback}
      >
        {page.render()}
      </ErrorBoundary>
    </div>
  );
};

/* ---------------- Block Type ---------------- */
interface BlockTypeSlotProps extends BaseProps {
  type: string;
  config: unknown;
  item?: Block.Item;
  inConfig?: boolean;
}

interface PluginBlockBodyProps {
  def: BlockTypeDef;
  className?: string;
  chartId: string;
  config: unknown;
  item: Block.Item;
  inConfig?: boolean;
  time: React.ContextType<typeof TimeContext>;
}

// 必须渲染在 BlockActions 内，才能拿到事件菜单状态并回写点击
const PluginBlockBody: React.FC<PluginBlockBodyProps> = (props) => {
  const { def, className, chartId, config, item, inConfig, time } = props;
  const { actionState, onShowActions } = useBlockAction({});
  const { dsItems, dbItems, getDbColByDsColIdAndQuery } = useDbs();
  const variableValues = useBoardVariables(item.boardId);
  // 插件卡片自己发查询，看不到宿主事件。把下钻/联动写进 reqParams 再交给插件
  const eventItems = useAppSelector(
    (state) =>
      state.eventAction.actionsStorage?.[item.boardId]?.filter(
        (eventItem) =>
          eventItem.boardId === item.boardId &&
          eventItem.toBlockId === item.id,
      ) || [],
    isEqual,
  );
  const queryItem = useMemo(() => {
    const hasVariables = Object.keys(variableValues).length > 0;
    if (!item.reqParams || (eventItems.length === 0 && !hasVariables)) {
      return item;
    }
    return {
      ...item,
      reqParams: block.makeQueryRepParams(
        item.reqParams,
        eventItems,
        (query, dsColId) =>
          dsColId ? getDbColByDsColIdAndQuery(dsColId, query)?.name : undefined,
        variableValues,
      ),
    };
  }, [item, eventItems, dsItems, dbItems, variableValues]);
  const hasActions =
    (def.actionIds && def.actionIds.length > 0) ||
    (def.triggers && def.triggers.length > 0);
  const showActions = React.useCallback(
    (params: BlockActionShowParams) => {
      onShowActions({
        posX: params.posX,
        posY: params.posY,
        serieId: params.serieId || item.id,
        mValue: params.mValue ?? 0,
        dValue: params.dValue,
        mUnit: params.mUnit,
        xValue: params.xValue,
        dimensions: params.dimensions as Query.FieldDimension[] | undefined,
        startTime: params.startTime,
        endTime: params.endTime,
        relativeTime: params.relativeTime,
        startTimestamp: params.startTimestamp,
        endTimestamp: params.endTimestamp,
        width: params.width,
        height: params.height,
      });
    },
    [item.id, onShowActions],
  );
  return (
    <div
      id={chartId}
      className={classnames(styles["plugin-slot-block-type"], className)}
    >
      <ErrorBoundary
        key={getRegKey(def) || def.type}
        FallbackComponent={Fallback}
      >
        {def.render({
          config,
          item: queryItem,
          inConfig,
          time,
          chartId,
          actionsVisible: !!actionState?.visible,
          onShowActions: !inConfig && hasActions ? showActions : undefined,
        })}
      </ErrorBoundary>
    </div>
  );
};

const BlockTypeSlot: React.FC<BlockTypeSlotProps> = (props) => {
  const { className, type, config, item, inConfig } = props;
  const v = useRegistryVersion();
  // 被时间过滤器连上时，这里已经换成过滤器时间
  const time = useBlockQueryTime(item);
  const def: BlockTypeDef | undefined = useMemo(
    () => getBlockType(type),
    [v, type],
  );
  const chartId = useMemo(
    () => `plugin-block-${item?.id || type}`,
    [item?.id, type],
  );
  if (!def) {
    const missing = (
      <div
        className={classnames(
          styles["plugin-slot-block-type"],
          styles["plugin-slot-block-missing"],
          className,
        )}
      >
        <MissingPluginBlock type={type} />
      </div>
    );
    if (!item) {
      return missing;
    }
    return (
      <BlockFrame item={item} inConfig={inConfig}>
        {missing}
      </BlockFrame>
    );
  }
  if (!item) {
    return (
      <div
        id={chartId}
        className={classnames(styles["plugin-slot-block-type"], className)}
      >
        <ErrorBoundary
          key={getRegKey(def) || def.type}
          FallbackComponent={Fallback}
        >
          {def.render({ config, inConfig, time, chartId })}
        </ErrorBoundary>
      </div>
    );
  }
  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <BlockActions bConfig={item} inConfig={inConfig} chartId={chartId}>
        <PluginBlockBody
          def={def}
          className={className}
          chartId={chartId}
          config={config}
          item={item}
          inConfig={inConfig}
          time={time}
        />
      </BlockActions>
    </BlockFrame>
  );
};

/** Combined export: use named slot components directly. */
const PluginSlot = {
  ActivityBar: ActivityBarSlot,
  PrimarySidebar: PrimarySidebarSlot,
  PanelTabs: PanelTabsSlot,
  Footer: FooterSlot,
  Route: RouteSlot,
  Workbench: WorkbenchSlot,
  BlockType: BlockTypeSlot,
};

export {
  ActivityBarSlot,
  PrimarySidebarSlot,
  PanelTabsSlot,
  FooterSlot,
  RouteSlot,
  WorkbenchSlot,
  BlockTypeSlot,
};

export default PluginSlot;

/** Exposed helpers so host components can list/search available contributions. */
export const listPluginActivityBarItems = (): ActivityBarItemDef[] =>
  getActivityBarItems();
export const getPluginActivityBarItem = (id: string) =>
  getActivityBarItemWithPluginId(id);
export const getPrimarySidebarView = (id: string) =>
  getRegistryPrimarySidebarView(id);
export const getBespokePrimarySidebarView = (pluginId: string) =>
  getPluginPrimarySidebarView(pluginId);
export const listPluginPanelTabs = (): PanelTabDef[] => getPanelTabs();
export const listPluginRoutePages = (): RoutePageDef[] => getRoutePages();
export const listPluginWorkbenchPages = (): WorkbenchPageDef[] =>
  getWorkbenchPages();
export const listPluginBlockTypes = (): BlockTypeDef[] => getAllBlockTypes();
