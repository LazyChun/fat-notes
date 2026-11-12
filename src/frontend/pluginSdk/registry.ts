/*
 * Central contribution registry for bespoke plugins.
 *
 * Each plugin's `activate(sdk)` may register UI contributions (activity bar
 * items, sidebar views, panel tabs, footer items, route pages, block types,
 * commands, menus, event listeners). This module stores them in module-local
 * Maps and exposes listen/dispose hooks so <PluginSlot/> components can
 * render the contents reactively.
 */

import {
  bindBlockConfigDocSource,
  notifyBlockConfigDocs,
} from "./blockConfigDocSync";
import type {
  ActivityBarItemDef,
  Disposable,
  FooterItemDef,
  MenuItemDef,
  PanelTabDef,
  PluginAiSettingsSectionDef,
  PluginFlowNodeTypeDef,
  PluginSearchItemDef,
  RoutePageDef,
  RouteSnapshot,
  SearchProviderDef,
  SidebarViewDef,
  SidebarSlot,
  BlockCategoryDef,
  BlockDisplayConfigDef,
  BlockConfigDoc,
  BlockTypeDef,
  SettingsPageDef,
  WorkbenchPageDef,
} from "./types";

export type SlotKey =
  | "activityBar"
  | "primarySidebar"
  | "secondarySidebar"
  | "panel"
  | "footer"
  | "route"
  | "blockType"
  | "blockDisplayConfig"
  | "settingsPage"
  | "menu";

type Listener = () => void;

interface OwnedDef {
  pluginId: string;
  order: number;
}

/** Contributions tagged with their owning pluginId so we can dispose-by-plugin. */
const activityBarItems = new Map<
  string,
  OwnedDef & { def: ActivityBarItemDef }
>();
const primarySidebarViews = new Map<
  string,
  OwnedDef & { def: SidebarViewDef }
>();
const secondarySidebarViews = new Map<
  string,
  OwnedDef & { def: SidebarViewDef }
>();
const panelTabs = new Map<string, OwnedDef & { def: PanelTabDef }>();
const footerItems = new Map<string, OwnedDef & { def: FooterItemDef }>();
const routePages = new Map<string, OwnedDef & { def: RoutePageDef }>();
const blockTypes = new Map<string, OwnedDef & { def: BlockTypeDef }>();
const blockCategories = new Map<string, OwnedDef & { def: BlockCategoryDef }>();
const blockDisplayConfigs = new Map<
  string,
  OwnedDef & { def: BlockDisplayConfigDef }
>();
const settingsPages = new Map<string, OwnedDef & { def: SettingsPageDef }>();
const workbenchPages = new Map<string, OwnedDef & { def: WorkbenchPageDef }>();
const searchProviders = new Map<
  string,
  OwnedDef & { def: SearchProviderDef }
>();
/**
 * Plugins currently requesting the secondary sidebar to be hidden.
 * Keyed by `${pluginId}:${uniqueToken}` so a single plugin can register
 * multiple independent hide requests and dispose them individually.
 */
const hideSecondarySidebarRequests = new Set<string>();
/**
 * Plugins currently requesting the bottom panel to be hidden.
 * Same keying scheme as `hideSecondarySidebarRequests`.
 */
const hidePanelRequests = new Set<string>();
const commandHandlers = new Map<
  string,
  {
    pluginId: string;
    handler: (...args: unknown[]) => unknown | Promise<unknown>;
  }
>();
const menus = new Map<
  string,
  Array<{ pluginId: string; items: MenuItemDef[] }>
>();
const eventListeners = new Map<
  string,
  Array<{ pluginId: string; cb: (payload: unknown) => void }>
>();

const listeners = new Set<Listener>();
let orderCounter = 0;
/** Monotonic version bumped on every notify() — React useSyncExternalStore snapshot. */
let registryVersion = 0;

/**
 * Stable per-registration key stamped onto every contribution def we return.
 *
 * Why not just use `def.id` as the React key? In dev-mode hot-reload, the
 * plugin is unloaded and re-loaded with the *same* logical id — but the new
 * `render()` closure may close over freshly-loaded component functions. If
 * React kept the old ErrorBoundary subtree around (same key), it could end
 * up reusing the previous element identity and never actually re-rendering
 * the new component's output. Bumping `orderCounter` on every registration
 * produces a brand-new key whenever a contribution is re-registered, which
 * forces React to unmount & remount the contribution's subtree cleanly.
 */
export const REG_KEY: unique symbol = Symbol.for("fatNotes.pluginRegKey");

/** Retrieve the stable per-registration key attached to a contribution def. */
export function getRegKey(def: unknown): string | undefined {
  if (!def || typeof def !== "object") return undefined;
  const v = (def as Record<symbol, unknown>)[REG_KEY];
  return typeof v === "string" ? v : undefined;
}

/** Attach a unique regKey to a (shallow-copied) def so the host can use it as a React key. */
function tagDef<T extends object>(
  def: T,
  pluginId: string,
  order: number,
  idHint: string,
): T {
  const copy: T & Record<symbol, string> = { ...def } as T &
    Record<symbol, string>;
  (copy as Record<symbol, string>)[REG_KEY] = `${pluginId}:${order}:${idHint}`;
  return copy;
}

function notify() {
  registryVersion += 1;
  listeners.forEach((l) => {
    try {
      l();
    } catch {
      /* ignore */
    }
  });
}

export function subscribe(l: Listener): Disposable {
  listeners.add(l);
  return {
    dispose() {
      listeners.delete(l);
    },
  };
}

/** Current registry version — use as a useSyncExternalStore snapshot. */
export function getRegistryVersion(): number {
  return registryVersion;
}

/* ------------------- Activity Bar ------------------- */
export function registerActivityBarItem(
  pluginId: string,
  def: ActivityBarItemDef,
): Disposable {
  const order = orderCounter++;
  activityBarItems.set(def.id, {
    pluginId,
    order,
    def: tagDef(def, pluginId, order, def.id),
  });
  notify();
  return {
    dispose() {
      activityBarItems.delete(def.id);
      notify();
    },
  };
}

export function getActivityBarItems(): ActivityBarItemDef[] {
  return Array.from(activityBarItems.values())
    .sort((a, b) => a.order - b.order)
    .map((x) => x.def);
}

export function getActivityBarItemsWithPluginId(): Array<{
  item: ActivityBarItemDef;
  pluginId: string;
}> {
  return Array.from(activityBarItems.values())
    .sort((a, b) => a.order - b.order)
    .map((x) => ({ item: x.def, pluginId: x.pluginId }));
}

export function getActivityBarItemWithPluginId(
  id: string,
): { item: ActivityBarItemDef; pluginId: string } | undefined {
  const entry = activityBarItems.get(id);
  if (!entry) return undefined;
  return { item: entry.def, pluginId: entry.pluginId };
}

/* ------------------- Sidebar Views ------------------- */
export function registerSidebarView(
  pluginId: string,
  slot: SidebarSlot,
  def: SidebarViewDef,
): Disposable {
  const map = slot === "primary" ? primarySidebarViews : secondarySidebarViews;
  const order = orderCounter++;
  map.set(def.id, {
    pluginId,
    order,
    def: tagDef(def, pluginId, order, def.id),
  });
  notify();
  return {
    dispose() {
      map.delete(def.id);
      notify();
    },
  };
}

export function getPrimarySidebarView(id: string): SidebarViewDef | undefined {
  return primarySidebarViews.get(id)?.def;
}

export function getPluginPrimarySidebarViewId(pluginId: string): string {
  return `${pluginId}.primarySidebar`;
}

export function getPluginPrimarySidebarView(
  pluginId: string,
): SidebarViewDef | undefined {
  return getPrimarySidebarView(getPluginPrimarySidebarViewId(pluginId));
}

export function getSecondarySidebarViews(): SidebarViewDef[] {
  return Array.from(secondarySidebarViews.values())
    .sort((a, b) => a.order - b.order)
    .map((x) => x.def);
}

/* ------------------- Panel Tabs ------------------- */
export function registerPanelTab(
  pluginId: string,
  def: PanelTabDef,
): Disposable {
  const order = orderCounter++;
  panelTabs.set(def.id, {
    pluginId,
    order,
    def: tagDef(def, pluginId, order, def.id),
  });
  notify();
  return {
    dispose() {
      panelTabs.delete(def.id);
      notify();
    },
  };
}

export function getPanelTabs(): PanelTabDef[] {
  return Array.from(panelTabs.values())
    .sort((a, b) => a.order - b.order)
    .map((x) => x.def);
}

/* ------------------- Footer Items ------------------- */
export function registerFooterItem(
  pluginId: string,
  def: FooterItemDef,
): Disposable {
  const order = orderCounter++;
  footerItems.set(def.id, {
    pluginId,
    order,
    def: tagDef(def, pluginId, order, def.id),
  });
  notify();
  return {
    dispose() {
      footerItems.delete(def.id);
      notify();
    },
  };
}

export function getFooterItems(): FooterItemDef[] {
  return Array.from(footerItems.values())
    .sort((a, b) => a.order - b.order)
    .map((x) => x.def);
}

/* ------------------- Route Pages ------------------- */
export function registerRoutePage(
  pluginId: string,
  def: RoutePageDef,
): Disposable {
  const order = orderCounter++;
  routePages.set(def.path, {
    pluginId,
    order,
    def: tagDef(def, pluginId, order, def.path),
  });
  notify();
  return {
    dispose() {
      routePages.delete(def.path);
      notify();
    },
  };
}

export function getRoutePages(): RoutePageDef[] {
  return Array.from(routePages.values())
    .sort((a, b) => a.order - b.order)
    .map((x) => x.def);
}

/* ------------------- Block Types ------------------- */

/** 卡片类型曾经由哪个插件提供。卸载后注册项会清掉，这条记录留下来给空卡片提示用。 */
export interface BlockTypeProviderRecord {
  type: string;
  pluginId: string;
  pluginName: string;
  title: string;
}

const BLOCK_TYPE_PROVIDER_KEY = "fatNotes.blockTypeProviders";
const blockTypeProviders = new Map<string, BlockTypeProviderRecord>();
const pluginNames = new Map<string, string>();
const reloadingPluginIds = new Set<string>();
let pluginsSynced = false;

const canUseStorage = (): boolean => {
  try {
    return typeof localStorage !== "undefined";
  } catch {
    return false;
  }
};

const persistBlockTypeProviders = (): void => {
  if (!canUseStorage()) {
    return;
  }
  try {
    localStorage.setItem(
      BLOCK_TYPE_PROVIDER_KEY,
      JSON.stringify(Array.from(blockTypeProviders.values())),
    );
  } catch {
    /* 存储不可用时仅保留本次会话的内存记录 */
  }
};

const loadBlockTypeProviders = (): void => {
  if (!canUseStorage()) {
    return;
  }
  try {
    const raw = localStorage.getItem(BLOCK_TYPE_PROVIDER_KEY);
    if (!raw) {
      return;
    }
    const parsed = JSON.parse(raw) as BlockTypeProviderRecord[];
    if (!Array.isArray(parsed)) {
      return;
    }
    parsed.forEach((item) => {
      if (!item || !item.type || !item.pluginId) {
        return;
      }
      blockTypeProviders.set(item.type, item);
      if (item.pluginName) {
        pluginNames.set(item.pluginId, item.pluginName);
      }
    });
  } catch {
    /* 忽略损坏的本地记录 */
  }
};

loadBlockTypeProviders();

/** 记住插件展示名，供卡片类型登记和卸载后的提示使用。 */
export function rememberPluginName(pluginId: string, pluginName: string): void {
  const name = (pluginName || "").trim();
  if (!pluginId || !name) {
    return;
  }
  pluginNames.set(pluginId, name);
  let changed = false;
  blockTypeProviders.forEach((record, type) => {
    if (record.pluginId === pluginId && record.pluginName !== name) {
      blockTypeProviders.set(type, { ...record, pluginName: name });
      changed = true;
    }
  });
  if (changed) {
    persistBlockTypeProviders();
  }
}

const rememberBlockTypeProvider = (
  pluginId: string,
  def: BlockTypeDef,
): void => {
  const next: BlockTypeProviderRecord = {
    type: def.type,
    pluginId,
    pluginName: pluginNames.get(pluginId) || "",
    title: def.title || "",
  };
  const prev = blockTypeProviders.get(def.type);
  if (
    prev &&
    prev.pluginId === next.pluginId &&
    prev.pluginName === next.pluginName &&
    prev.title === next.title
  ) {
    return;
  }
  blockTypeProviders.set(def.type, next);
  persistBlockTypeProviders();
};

export function getBlockTypeProvider(
  type: string,
): BlockTypeProviderRecord | undefined {
  return blockTypeProviders.get(type);
}

/** 插件正在热重载时先显示加载，避免卸载间隙误报“未安装”。 */
export function setPluginReloading(pluginId: string, reloading: boolean): void {
  if (!pluginId) {
    return;
  }
  const existed = reloadingPluginIds.has(pluginId);
  if (reloading) {
    reloadingPluginIds.add(pluginId);
  } else {
    reloadingPluginIds.delete(pluginId);
  }
  if (existed !== reloadingPluginIds.has(pluginId)) {
    notify();
  }
}

export function isPluginReloading(pluginId: string): boolean {
  return !!pluginId && reloadingPluginIds.has(pluginId);
}

/** 首轮插件同步结束后才允许展示“未安装”提示，避免启动时空卡片闪一下。 */
export function markPluginsSynced(): void {
  if (pluginsSynced) {
    return;
  }
  pluginsSynced = true;
  notify();
}

export function hasSyncedPlugins(): boolean {
  return pluginsSynced;
}

function readPluginBlockConfigDocs(pluginId: string): BlockConfigDoc[] {
  const docs: BlockConfigDoc[] = [];
  for (const item of blockTypes.values()) {
    if (item.pluginId !== pluginId || !item.def.configDoc) {
      continue;
    }
    const doc = item.def.configDoc;
    const type = String(doc.type || item.def.type || "").trim();
    const title = String(doc.title || item.def.title || "").trim();
    if (!type || !title) {
      continue;
    }
    docs.push({ ...doc, type, title });
  }
  return docs;
}

bindBlockConfigDocSource(readPluginBlockConfigDocs);

export function registerBlockType(
  pluginId: string,
  def: BlockTypeDef,
): Disposable {
  const order = orderCounter++;
  rememberBlockTypeProvider(pluginId, def);
  blockTypes.set(def.type, {
    pluginId,
    order,
    def: tagDef(def, pluginId, order, def.type),
  });
  notify();
  notifyBlockConfigDocs(pluginId);
  return {
    dispose() {
      const current = blockTypes.get(def.type);
      if (current?.order !== order) {
        return;
      }
      blockTypes.delete(def.type);
      notify();
      notifyBlockConfigDocs(pluginId);
    },
  };
}

export function getBlockType(type: string): BlockTypeDef | undefined {
  return blockTypes.get(type)?.def;
}

export function registerBlockCategory(
  pluginId: string,
  def: BlockCategoryDef,
): Disposable {
  const id = def?.id?.trim();
  if (!id) {
    return { dispose() {} };
  }
  const order = orderCounter++;
  blockCategories.set(id, {
    pluginId,
    order,
    def: { ...def, id },
  });
  notify();
  return {
    dispose() {
      const current = blockCategories.get(id);
      if (current?.order !== order) return;
      blockCategories.delete(id);
      notify();
    },
  };
}

export function getBlockCategories(): BlockCategoryDef[] {
  return Array.from(blockCategories.values())
    .sort((a, b) => a.order - b.order)
    .map((item) => item.def);
}

export function getBlockCategoryTitle(id: string): string | undefined {
  const title = blockCategories.get(id)?.def.title?.trim();
  return title || undefined;
}

export function getAllBlockTypes(): BlockTypeDef[] {
  return Array.from(blockTypes.values())
    .sort((a, b) => {
      const ai = a.def.index ?? Number.MAX_SAFE_INTEGER;
      const bi = b.def.index ?? Number.MAX_SAFE_INTEGER;
      if (ai !== bi) {
        return ai - bi;
      }
      return a.order - b.order;
    })
    .map((x) => x.def);
}

/* ------------------- Block Display Configs ------------------- */
export function registerBlockDisplayConfig(
  pluginId: string,
  def: BlockDisplayConfigDef,
): Disposable {
  const order = orderCounter++;
  blockDisplayConfigs.set(def.id, {
    pluginId,
    order,
    def: tagDef(def, pluginId, order, def.id),
  });
  notify();
  return {
    dispose() {
      blockDisplayConfigs.delete(def.id);
      notify();
    },
  };
}

export function getBlockDisplayConfigs(
  blockType?: string,
): BlockDisplayConfigDef[] {
  return Array.from(blockDisplayConfigs.values())
    .sort((a, b) => a.order - b.order)
    .map((x) => x.def)
    .filter((x) => {
      if (!blockType) return x.blockType === "*";
      return x.blockType === blockType || x.blockType === "*";
    });
}

/* ------------------- Flow Node Types ------------------- */

/** Flow node type contributed by a plugin, tagged with owner + reg key. */
export interface OwnedFlowNodeType {
  pluginId: string;
  def: PluginFlowNodeTypeDef;
}

/**
 * Flow node type 曾经由哪个插件提供。卸载后注册项清掉，这条记录留下来给
 * 旧 flow 里的"插件未安装"占位提示用（与 blockTypeProviders 同一模式）。
 */
export interface FlowNodeTypeProviderRecord {
  type: string;
  pluginId: string;
  pluginName: string;
  name: string;
}

const FLOW_NODE_TYPE_PROVIDER_KEY = "fatNotes.flowNodeTypeProviders";
const flowNodeTypes = new Map<string, OwnedFlowNodeType>();
const flowNodeTypeProviders = new Map<string, FlowNodeTypeProviderRecord>();

const persistFlowNodeTypeProviders = (): void => {
  if (!canUseStorage()) return;
  try {
    localStorage.setItem(
      FLOW_NODE_TYPE_PROVIDER_KEY,
      JSON.stringify(Array.from(flowNodeTypeProviders.values())),
    );
  } catch {
    /* 存储不可用时仅保留内存记录 */
  }
};

const loadFlowNodeTypeProviders = (): void => {
  if (!canUseStorage()) return;
  try {
    const raw = localStorage.getItem(FLOW_NODE_TYPE_PROVIDER_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as FlowNodeTypeProviderRecord[];
    if (!Array.isArray(parsed)) return;
    parsed.forEach((item) => {
      if (!item || !item.type || !item.pluginId) return;
      flowNodeTypeProviders.set(item.type, item);
    });
  } catch {
    /* 忽略损坏的本地记录 */
  }
};

loadFlowNodeTypeProviders();

const rememberFlowNodeTypeProvider = (
  pluginId: string,
  def: PluginFlowNodeTypeDef,
): void => {
  const next: FlowNodeTypeProviderRecord = {
    type: def.type,
    pluginId,
    pluginName: pluginNames.get(pluginId) || "",
    name: def.name || "",
  };
  const prev = flowNodeTypeProviders.get(def.type);
  if (
    prev &&
    prev.pluginId === next.pluginId &&
    prev.pluginName === next.pluginName &&
    prev.name === next.name
  ) {
    return;
  }
  flowNodeTypeProviders.set(def.type, next);
  persistFlowNodeTypeProviders();
};

export function registerFlowNodeType(
  pluginId: string,
  def: PluginFlowNodeTypeDef,
): Disposable {
  const order = orderCounter++;
  rememberFlowNodeTypeProvider(pluginId, def);
  flowNodeTypes.set(def.type, {
    pluginId,
    def: tagDef(def, pluginId, order, def.type) as PluginFlowNodeTypeDef,
  });
  notify();
  return {
    dispose() {
      flowNodeTypes.delete(def.type);
      notify();
    },
  };
}

/** Look up a plugin-contributed flow node type by node type id. */
export function getPluginFlowNodeType(
  type: string,
): PluginFlowNodeTypeDef | undefined {
  return flowNodeTypes.get(type)?.def;
}

/** All plugin-contributed flow node types (registration order). */
export function getAllPluginFlowNodeTypes(): PluginFlowNodeTypeDef[] {
  return Array.from(flowNodeTypes.values()).map((x) => x.def);
}

/**
 * 持久化的"该类型曾由某插件提供"记录。用于插件未安装时在画布/编辑抽屉
 * 展示安装指引（区别于完全未知的节点类型）。
 */
export function getFlowNodeTypeProvider(
  type: string,
): FlowNodeTypeProviderRecord | undefined {
  return flowNodeTypeProviders.get(type);
}

/* ------------------- AI Settings Sections ------------------- */

/** AI settings section contributed by a plugin, tagged with owner + reg key. */
export interface OwnedAiSettingsSection {
  pluginId: string;
  def: PluginAiSettingsSectionDef;
}

/**
 * AI settings section 曾经由哪个插件提供。卸载后注册项清掉，这条记录留下来给
 * AI 配置侧边栏的"插件未安装"占位提示用（与 flowNodeTypeProviders 同一模式）。
 */
export interface AiSettingsSectionProviderRecord {
  id: string;
  pluginId: string;
  pluginName: string;
  i18nTitleKey: string;
  order?: number;
}

const AI_SETTINGS_SECTION_PROVIDER_KEY = "fatNotes.aiSettingsSectionProviders";
const aiSettingsSections = new Map<string, OwnedAiSettingsSection>();
const aiSettingsSectionProviders = new Map<
  string,
  AiSettingsSectionProviderRecord
>();

const persistAiSettingsSectionProviders = (): void => {
  if (!canUseStorage()) return;
  try {
    localStorage.setItem(
      AI_SETTINGS_SECTION_PROVIDER_KEY,
      JSON.stringify(Array.from(aiSettingsSectionProviders.values())),
    );
  } catch {
    /* 存储不可用时仅保留内存记录 */
  }
};

const loadAiSettingsSectionProviders = (): void => {
  if (!canUseStorage()) return;
  try {
    const raw = localStorage.getItem(AI_SETTINGS_SECTION_PROVIDER_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as AiSettingsSectionProviderRecord[];
    if (!Array.isArray(parsed)) return;
    parsed.forEach((item) => {
      if (!item || !item.id || !item.pluginId) return;
      aiSettingsSectionProviders.set(item.id, {
        ...item,
        i18nTitleKey: item.i18nTitleKey || "",
        pluginName: item.pluginName || "",
      });
    });
  } catch {
    /* 忽略损坏的本地记录 */
  }
};

loadAiSettingsSectionProviders();

const rememberAiSettingsSectionProvider = (
  pluginId: string,
  def: PluginAiSettingsSectionDef,
): void => {
  const next: AiSettingsSectionProviderRecord = {
    id: def.id,
    pluginId,
    pluginName: pluginNames.get(pluginId) || "",
    i18nTitleKey: def.i18nTitleKey || "",
    order: def.order,
  };
  const prev = aiSettingsSectionProviders.get(def.id);
  if (
    prev &&
    prev.pluginId === next.pluginId &&
    prev.pluginName === next.pluginName &&
    prev.i18nTitleKey === next.i18nTitleKey &&
    prev.order === next.order
  ) {
    return;
  }
  aiSettingsSectionProviders.set(def.id, next);
  persistAiSettingsSectionProviders();
};

export function registerAiSettingsSection(
  pluginId: string,
  def: PluginAiSettingsSectionDef,
): Disposable {
  const order = orderCounter++;
  rememberAiSettingsSectionProvider(pluginId, def);
  aiSettingsSections.set(def.id, {
    pluginId,
    def: tagDef(def, pluginId, order, def.id) as PluginAiSettingsSectionDef,
  });
  notify();
  return {
    dispose() {
      aiSettingsSections.delete(def.id);
      notify();
    },
  };
}

/** Look up a plugin-contributed AI settings section by tab id. */
export function getPluginAiSettingsSection(
  id: string,
): PluginAiSettingsSectionDef | undefined {
  return aiSettingsSections.get(id)?.def;
}

/** All plugin-contributed AI settings sections (registration order). */
export function getAllPluginAiSettingsSections(): PluginAiSettingsSectionDef[] {
  return Array.from(aiSettingsSections.values()).map((x) => x.def);
}

/**
 * 持久化的"该 section 曾由某插件提供"记录。用于插件未安装时在 AI 配置
 * 侧边栏/内容区展示安装指引（区别于完全未知的 tab id）。
 */
export function getAiSettingsSectionProvider(
  id: string,
): AiSettingsSectionProviderRecord | undefined {
  return aiSettingsSectionProviders.get(id);
}

/** All persisted provider records (menu placeholder entries). */
export function getAllAiSettingsSectionProviders(): AiSettingsSectionProviderRecord[] {
  return Array.from(aiSettingsSectionProviders.values());
}

/* ------------------- Settings Pages ------------------- */
export function registerSettingsPage(
  pluginId: string,
  def: SettingsPageDef,
): Disposable {
  const order = orderCounter++;
  settingsPages.set(def.id, {
    pluginId,
    order,
    def: tagDef(def, pluginId, order, def.id),
  });
  notify();
  return {
    dispose() {
      settingsPages.delete(def.id);
      notify();
    },
  };
}

export function getSettingsPage(id: string): SettingsPageDef | undefined {
  return settingsPages.get(id)?.def;
}

export function getAllSettingsPages(): SettingsPageDef[] {
  return Array.from(settingsPages.values()).map((x) => x.def);
}

export function getAllSettingsPagesWithPluginId(): Array<{
  pluginId: string;
  def: SettingsPageDef;
}> {
  return Array.from(settingsPages.values()).map((x) => ({
    pluginId: x.pluginId,
    def: x.def,
  }));
}

/* ------------------- Workbench Pages ------------------- */
export function registerWorkbenchPage(
  pluginId: string,
  def: WorkbenchPageDef,
): Disposable {
  const order = orderCounter++;
  workbenchPages.set(def.id, {
    pluginId,
    order,
    def: tagDef(def, pluginId, order, def.id),
  });
  notify();
  return {
    dispose() {
      workbenchPages.delete(def.id);
      notify();
    },
  };
}

export function getWorkbenchPages(): WorkbenchPageDef[] {
  return Array.from(workbenchPages.values())
    .sort((a, b) => a.order - b.order)
    .map((x) => x.def);
}

/* ------------------- Search Providers ------------------- */
export function registerSearchProvider(
  pluginId: string,
  def: SearchProviderDef,
): Disposable {
  const order = orderCounter++;
  searchProviders.set(def.id, {
    pluginId,
    order,
    def: tagDef(def, pluginId, order, def.id),
  });
  notify();
  return {
    dispose() {
      searchProviders.delete(def.id);
      notify();
    },
  };
}

export function getSearchProviders(): Array<{
  pluginId: string;
  def: SearchProviderDef;
}> {
  return Array.from(searchProviders.values())
    .sort((a, b) => a.order - b.order)
    .map((x) => ({ pluginId: x.pluginId, def: x.def }));
}

/** 按 pluginId/providerId/itemId 解析当前注册的搜索项（recent 重放 / icon 回退用） */
export function resolvePluginSearchItem(
  pluginId: string,
  providerId: string,
  itemId: string,
): { provider: SearchProviderDef; item: PluginSearchItemDef } | undefined {
  const entry = searchProviders.get(providerId);
  if (!entry || entry.pluginId !== pluginId) return undefined;
  const item = entry.def.items.find((x) => x.id === itemId);
  if (!item) return undefined;
  return { provider: entry.def, item };
}

/* ------------------- Hide Secondary Sidebar ------------------- */
let hideSecondarySidebarCounter = 0;

export function registerHideSecondarySidebar(pluginId: string): Disposable {
  hideSecondarySidebarCounter += 1;
  const key = `${pluginId}:${hideSecondarySidebarCounter}`;
  hideSecondarySidebarRequests.add(key);
  notify();
  return {
    dispose() {
      if (hideSecondarySidebarRequests.delete(key)) {
        notify();
      }
    },
  };
}

export function shouldHideSecondarySidebar(): boolean {
  return hideSecondarySidebarRequests.size > 0;
}

/* ------------------- Hide Panel ------------------- */
let hidePanelCounter = 0;

export function registerHidePanel(pluginId: string): Disposable {
  hidePanelCounter += 1;
  const key = `${pluginId}:${hidePanelCounter}`;
  hidePanelRequests.add(key);
  notify();
  return {
    dispose() {
      if (hidePanelRequests.delete(key)) {
        notify();
      }
    },
  };
}

export function shouldHidePanel(): boolean {
  return hidePanelRequests.size > 0;
}

/* ------------------- Commands ------------------- */
export function registerCommand(
  pluginId: string,
  id: string,
  handler: (...args: unknown[]) => unknown | Promise<unknown>,
): Disposable {
  commandHandlers.set(id, { pluginId, handler });
  return {
    dispose() {
      commandHandlers.delete(id);
    },
  };
}

export async function executeCommand<T = unknown>(
  id: string,
  ...args: unknown[]
): Promise<T> {
  const entry = commandHandlers.get(id);
  if (!entry) {
    throw new Error(`Command not found: ${id}`);
  }
  return (await entry.handler(...args)) as T;
}

/* ------------------- Menus ------------------- */
export function registerMenu(
  pluginId: string,
  target: string,
  items: MenuItemDef[],
): Disposable {
  const list = menus.get(target) || [];
  const entry = { pluginId, items };
  list.push(entry);
  menus.set(target, list);
  notify();
  return {
    dispose() {
      const curr = menus.get(target) || [];
      menus.set(
        target,
        curr.filter((x) => x !== entry),
      );
      notify();
    },
  };
}

export function getMenuItems(target: string): MenuItemDef[] {
  const list = menus.get(target) || [];
  return list.flatMap((x) => x.items);
}

/* ------------------- Events ------------------- */
export function addEventListener(
  pluginId: string,
  name: string,
  cb: (payload: unknown) => void,
): Disposable {
  const list = eventListeners.get(name) || [];
  const entry = { pluginId, cb };
  list.push(entry);
  eventListeners.set(name, list);
  return {
    dispose() {
      const curr = eventListeners.get(name) || [];
      eventListeners.set(
        name,
        curr.filter((x) => x !== entry),
      );
    },
  };
}

export function emitEvent(name: string, payload?: unknown): void {
  const list = eventListeners.get(name) || [];
  list.forEach((entry) => {
    try {
      entry.cb(payload);
    } catch {
      /* ignore */
    }
  });
}

/* ------------------- Router (in-memory, per plugin) ------------------- */
//
// Each bespoke plugin owns an independent history stack. Sharing one global
// stack caused plugins to clobber each other on activate (e.g. fat-tools
// writing `/tools/text-diff` made fat-stock show a 404 on first open).
// `registerRoutePage` remains host-wide (breadcrumbs / global nav). Each
// plugin's WorkbenchPage still reads `getCurrent()` / `onChange()` against
// its own stack.

interface HistoryEntry extends RouteSnapshot {
  /** PluginId that owns this history entry. */
  pluginId: string;
}

const routeHistoryByPlugin = new Map<string, HistoryEntry[]>();
const routeChangeListenersByPlugin = new Map<
  string,
  Set<(snapshot: RouteSnapshot) => void>
>();

function emptyRouteEntry(pluginId: string): HistoryEntry {
  return { path: "", params: {}, pluginId };
}

function getRouteHistory(pluginId: string): HistoryEntry[] {
  let history = routeHistoryByPlugin.get(pluginId);
  if (!history) {
    history = [emptyRouteEntry(pluginId)];
    routeHistoryByPlugin.set(pluginId, history);
  }
  return history;
}

function currentRouteEntry(pluginId: string): HistoryEntry {
  const history = getRouteHistory(pluginId);
  return history[history.length - 1];
}

function emitRouteChange(pluginId: string, entry: HistoryEntry): void {
  const snapshot: RouteSnapshot = { path: entry.path, params: entry.params };
  const listeners = routeChangeListenersByPlugin.get(pluginId);
  listeners?.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      /* ignore */
    }
  });
  // Route changes also count as a registry change — `subscribe()` listeners
  // (e.g. PluginSlot) re-render and pick up the new current path.
  notify();
}

export function routerNavigate(
  pluginId: string,
  path: string,
  params?: Record<string, unknown>,
): void {
  const history = getRouteHistory(pluginId);
  const next: HistoryEntry = {
    path: String(path || ""),
    params: params && typeof params === "object" ? { ...params } : {},
    pluginId,
  };
  // If the new entry matches the current top, just replace params to avoid
  // growing the stack with duplicate nav calls.
  const top = history[history.length - 1];
  if (top.path === next.path) {
    top.params = next.params;
    emitRouteChange(pluginId, top);
    return;
  }
  history.push(next);
  emitRouteChange(pluginId, next);
}

export function routerReplace(
  pluginId: string,
  path: string,
  params?: Record<string, unknown>,
): void {
  const history = getRouteHistory(pluginId);
  const next: HistoryEntry = {
    path: String(path || ""),
    params: params && typeof params === "object" ? { ...params } : {},
    pluginId,
  };
  history[history.length - 1] = next;
  emitRouteChange(pluginId, next);
}

export function routerBack(pluginId: string): void {
  const history = getRouteHistory(pluginId);
  if (history.length <= 1) return;
  history.pop();
  emitRouteChange(pluginId, history[history.length - 1]);
}

export function routerGetCurrent(pluginId: string): RouteSnapshot {
  const entry = currentRouteEntry(pluginId);
  return { path: entry.path, params: entry.params };
}

export function routerSubscribe(
  pluginId: string,
  cb: (snapshot: RouteSnapshot) => void,
): Disposable {
  let listeners = routeChangeListenersByPlugin.get(pluginId);
  if (!listeners) {
    listeners = new Set();
    routeChangeListenersByPlugin.set(pluginId, listeners);
  }
  listeners.add(cb);
  return {
    dispose() {
      const curr = routeChangeListenersByPlugin.get(pluginId);
      curr?.delete(cb);
      if (curr && curr.size === 0) {
        routeChangeListenersByPlugin.delete(pluginId);
      }
    },
  };
}

/* ------------------- Dispose by plugin ------------------- */
export function disposePlugin(pluginId: string): void {
  const filter = <V extends { pluginId: string }>(map: Map<string, V>) => {
    for (const [k, v] of Array.from(map.entries())) {
      if (v.pluginId === pluginId) map.delete(k);
    }
  };
  filter(activityBarItems);
  filter(primarySidebarViews);
  filter(secondarySidebarViews);
  filter(panelTabs);
  filter(footerItems);
  filter(routePages);
  filter(blockTypes);
  notifyBlockConfigDocs(pluginId);
  filter(blockCategories);
  filter(blockDisplayConfigs);
  filter(flowNodeTypes);
  filter(aiSettingsSections);
  filter(settingsPages);
  filter(workbenchPages);
  filter(searchProviders);

  for (const [k, v] of Array.from(commandHandlers.entries())) {
    if (v.pluginId === pluginId) commandHandlers.delete(k);
  }
  for (const [k, v] of Array.from(menus.entries())) {
    menus.set(
      k,
      v.filter((x) => x.pluginId !== pluginId),
    );
  }
  for (const [k, v] of Array.from(eventListeners.entries())) {
    eventListeners.set(
      k,
      v.filter((x) => x.pluginId !== pluginId),
    );
  }
  // Drop any outstanding hide-secondary-sidebar requests owned by this plugin.
  for (const key of Array.from(hideSecondarySidebarRequests)) {
    if (key.startsWith(`${pluginId}:`)) {
      hideSecondarySidebarRequests.delete(key);
    }
  }
  // Drop any outstanding hide-panel requests owned by this plugin.
  for (const key of Array.from(hidePanelRequests)) {
    if (key.startsWith(`${pluginId}:`)) {
      hidePanelRequests.delete(key);
    }
  }
  // Drop this plugin's private router history and listeners.
  routeHistoryByPlugin.delete(pluginId);
  routeChangeListenersByPlugin.delete(pluginId);
  notify();
}
