/*
 * Build a FatNotesPluginSDK instance for a specific plugin id.
 *
 * The SDK object handed to plugins at `activate(sdk)` is produced here.
 * It encapsulates Redux-store, auth-token, data-source/query/mutation REST
 * calls, basic UI primitives, and the registry (so plugins can contribute
 * UI elements). Plugins MUST NOT reach into internal imports directly.
 */
import React from "react";
import { IntlShape } from "react-intl";
import requests from "@/utils/requests";
import { installBlockConfigDocSync } from "./blockConfigDocSync";
import {
  isComponentMissingMessage,
  isFlowNotFoundMessage,
} from "@/utils/apiMessage";
import { getServerBase } from "@/utils/serverInfo";
import store from "@/reducers/store";
import type {
  ActivityBarItemDef,
  FlowApi,
  FlowExecuteInput,
  FlowSummaryItem,
  AssetApi,
  AssetCategory,
  AssetCreateFolderInput,
  AssetItem,
  AssetListQuery,
  AssetListResult,
  AssetPasteInput,
  AssetRevision,
  AssetUpdateInput,
  AssetUploadInput,
  BackendApi,
  CommandsApi,
  ContributionsApi,
  DataSourceApi,
  DataSourceItem,
  Disposable,
  EventsApi,
  FatNotesPluginSDK,
  FooterItemDef,
  HostInfo,
  I18nApi,
  MenuItemDef,
  ModalApi,
  MutationApi,
  PanelTabDef,
  PluginConfigApi,
  PluginBoardDependency,
  PluginBoardDetail,
  PluginBoardSaveInput,
  RemoteComponentsApi,
  PluginBoardBlockInput,
  PluginBoardsApi,
  PluginBlockBoxBoardApi,
  QueryApi,
  RoutePageDef,
  RouterApi,
  SearchProviderDef,
  SidebarSlot,
  SidebarViewDef,
  StoreApi,
  ThemeApi,
  ToastApi,
  UiApi,
  BlockConfigCommonApi,
  DataQueryCommonApi,
  BlockDisplayConfigDef,
  BlockTypeDef,
  SettingsPageDef,
  WorkbenchPageDef,
  AiApi,
  AiModelItem,
  AiChatInput,
  AiChatResult,
  AiKnowledgeBaseItem,
  AiMcpToolItem,
  AiSkillItem,
  ThinkFlowComponentProps,
  FlowLike,
  FlowExecuteResult,
  TimeSelectorProps,
  TrendComponentProps,
  TimeApi,
  UnitSelectorProps,
  CronSelectorProps,
  VarInputProps,
} from "./types";
import PluginBlockBox from "@/components/plugin/PluginBlockBox/PluginBlockBox";
import {
  BlockFlow,
  TimeSelector,
  UnitSelector,
  CronSelector,
  EasyVarInput,
} from "@/components";
import { useI18n } from "@/hooks";
import useFlowNode from "@/hooks/useFlowNode";
import { useAppDispatch, useAppSelector } from "@/reducers/store";
import {
  addKnowledgeBase,
  deleteKnowledgeBase,
  editKnowledgeBase,
  fetchAiConf,
  reorderKnowledgeBases,
  addOcr,
  deleteOcr,
  editOcr,
  reorderOcrs,
  setDefaultOcr,
} from "@/reducers/settings/aiSlice";
import { FlowNodeContext } from "@/contexts";
import {
  FatForm,
  IconButton,
  VarInput,
  Tip,
  Icon,
  EllipsisText,
  FatJsonEditor,
} from "@/components";
import AiSettingsEmpty from "@/components/frame/AiSettingsPage/components/AiSettingsEmpty/AiSettingsEmpty";
import { IconType } from "@/enums";
import { basic } from "@/utils";
import { TIME_FORMAT } from "@/utils/time";
import * as BlockConfigCommon from "@/components/frame/BlockConfig/components/DisplayConfig/components/Common";
import * as DataQueryCommon from "@/components/frame/BlockConfig/components/DataConfig/components/DataQueryCommon";
import * as FlowEditBase from "@/components/frame/BlockFlow/components/FlowEditDrawer/components/base";
import * as FlowNodeBase from "@/components/frame/BlockFlow/components/BlockFlowNode/components/base";
import blockUtils from "@/utils/block";
import { BlockType } from "enums";
import { TimeContext } from "@/contexts";
import { EndNodeExtraContext, type EndNodeExtraRenderer } from "@/contexts";
import { time as timeUtils } from "@/utils";
import {
  addEventListener,
  emitEvent,
  executeCommand,
  registerActivityBarItem,
  registerAiSettingsSection,
  registerCommand,
  registerFooterItem,
  registerHidePanel,
  registerHideSecondarySidebar,
  registerMenu,
  registerPanelTab,
  registerRoutePage,
  registerSidebarView,
  registerBlockCategory,
  registerBlockDisplayConfig,
  registerBlockType,
  registerFlowNodeType,
  registerSearchProvider,
  registerSettingsPage,
  registerWorkbenchPage,
  routerBack,
  routerGetCurrent,
  routerNavigate,
  routerReplace,
  routerSubscribe,
} from "./registry";

type ToastHandler = (msg: string) => void;

export interface HostIntegration {
  /** Current react-intl instance — lives outside React tree */
  intl?: IntlShape;
  /** Sonner-like or antd message toast handlers */
  toast?: ToastApi;
  /** Confirm modal resolver */
  confirm?: ModalApi["confirm"];
  /** App version and dev/prod mode */
  host: HostInfo;
}

let integration: HostIntegration = {
  host: { version: "0.1.0", mode: "prod" },
};

/** Fired when host injects/updates react-intl so plugins can re-merge getMessages(). */
const intlReadyListeners = new Set<() => void>();

/** Host calls this once during bootstrap to wire real services. */
export function setHostIntegration(next: Partial<HostIntegration>): void {
  const intlUpdated = next.intl != null && next.intl !== integration.intl;
  integration = { ...integration, ...next };
  // Plugin InitSdk effects often run before InitFrame injects intl (child
  // effects before parent). Notify so plugins re-fetch host message catalogs
  // and remote components (e.g. TimeSelector) stop showing raw i18n keys.
  if (intlUpdated) {
    intlReadyListeners.forEach((cb) => {
      try {
        cb();
      } catch {
        /* ignore */
      }
    });
  }
}

function noopToast(): ToastHandler {
  return () => {
    /* noop */
  };
}

function fallbackToast(): ToastApi {
  return {
    success: noopToast(),
    warn: noopToast(),
    error: noopToast(),
    info: noopToast(),
  };
}

function buildDataSourceApi(): DataSourceApi {
  return {
    async listDs(): Promise<DataSourceItem[]> {
      const resp = await requests.get<DataSourceItem[]>("app/ds/list");
      return resp.isOk && Array.isArray(resp.data) ? resp.data : [];
    },
    async getDs(id: string): Promise<DataSourceItem | null> {
      const resp = await requests.get<DataSourceItem>(`app/ds/get/${id}`);
      return resp.isOk ? resp.data || null : null;
    },
  };
}

function buildQueryApi(): QueryApi {
  return {
    async run<T = unknown>(
      queryId: string,
      params?: Record<string, unknown>,
    ): Promise<T> {
      const resp = await requests.post<T>("app/query/run", {
        id: queryId,
        params: params || {},
      });
      if (!resp.isOk) throw new Error(resp.message || "query failed");
      return resp.data as T;
    },
    async runRaw<T = unknown>(dsId: string, sql: string): Promise<T> {
      const resp = await requests.post<T>("app/query/runRaw", { dsId, sql });
      if (!resp.isOk) throw new Error(resp.message || "raw query failed");
      return resp.data as T;
    },
  };
}

function buildMutationApi(): MutationApi {
  return {
    async run<T = unknown>(
      mutationId: string,
      payload?: Record<string, unknown>,
    ): Promise<T> {
      const resp = await requests.post<T>("app/mutation/run", {
        id: mutationId,
        payload: payload || {},
      });
      if (!resp.isOk) throw new Error(resp.message || "mutation failed");
      return resp.data as T;
    },
    async insert<T = unknown>(
      dsId: string,
      table: string,
      row: Record<string, unknown>,
    ): Promise<T> {
      const resp = await requests.post<T>("app/mutation/insert", {
        dsId,
        table,
        row,
      });
      if (!resp.isOk) throw new Error(resp.message || "insert failed");
      return resp.data as T;
    },
  };
}

function buildFlowApi(): FlowApi {
  return {
    async list(): Promise<FlowSummaryItem[]> {
      const resp = await requests.post<FlowSummaryItem[]>(
        "app/flow/getFlows",
        {},
      );
      if (!resp.isOk) throw new Error(resp.message || "load flows failed");
      return Array.isArray(resp.data) ? resp.data : [];
    },
    async get<TFlow = FlowLike>(flowId: string): Promise<TFlow | null> {
      const resp = await requests.post<TFlow>("app/flow/getFlowById", {
        flowId,
      });
      if (!resp.isOk) {
        if (isFlowNotFoundMessage(resp.message)) {
          return null;
        }
        throw new Error(resp.message || "load flow failed");
      }
      return (resp.data || null) as TFlow | null;
    },
    async execute<
      TResult extends FlowExecuteResult = FlowExecuteResult,
      TFlow = FlowLike,
    >(input: FlowExecuteInput<TFlow>): Promise<TResult> {
      const resp = await requests.post<TResult>("app/flow/execute", {
        flowId: input?.flowId,
        flow: input?.flow,
        inputs: input?.inputs || {},
      });
      if (!resp.isOk) throw new Error(resp.message || "execute flow failed");
      return (resp.data || ({} as TResult)) as TResult;
    },
  };
}

function buildUiApi(): UiApi {
  // 插件 SDK 常先于宿主 InitFrame 注入创建，若此处快照 integration.toast
  // 会永久固化成 noop fallback；改为调用时惰性读取（与 modal.confirm 一致） - AgentCode
  const toast: ToastApi = {
    success: (msg) => (integration.toast || fallbackToast()).success(msg),
    warn: (msg) => (integration.toast || fallbackToast()).warn(msg),
    error: (msg) => (integration.toast || fallbackToast()).error(msg),
    info: (msg) => (integration.toast || fallbackToast()).info(msg),
  };
  const modal: ModalApi = {
    confirm: (opts) => {
      if (integration.confirm) return integration.confirm(opts);
      return Promise.resolve(
        typeof window !== "undefined" && window.confirm(opts.title),
      );
    },
  };
  const readTheme = (): string => {
    const s = store.getState().settings as unknown as {
      theme?: string;
    } | null;
    return (s?.theme as string) || "light";
  };
  const themeApi: ThemeApi = (() => {
    const listeners = new Set<(t: string) => void>();
    let last: string = readTheme();
    store.subscribe(() => {
      const curr: string = readTheme();
      if (curr !== last) {
        last = curr;
        listeners.forEach((cb) => {
          try {
            cb(curr);
          } catch {
            /* ignore */
          }
        });
      }
    });
    return {
      get: () => readTheme() as "light" | "dark",
      onChange(cb): Disposable {
        listeners.add(cb);
        return { dispose: () => listeners.delete(cb) };
      },
    };
  })();
  const i18nApi: I18nApi = (() => {
    const listeners = new Set<(l: string) => void>();
    let lastLocale: string = store.getState().settings?.locale || "zh_CN";
    // Notify locale listeners so plugins re-merge sdk.ui.i18n.getMessages().
    const notify = (locale: string) => {
      listeners.forEach((cb) => {
        try {
          cb(locale);
        } catch {
          /* ignore */
        }
      });
    };
    store.subscribe(() => {
      const curr: string = store.getState().settings?.locale || "zh_CN";
      if (curr !== lastLocale) {
        lastLocale = curr;
        notify(curr);
      }
    });
    // When host intl becomes available/updates after plugin mount, re-notify
    // with the current locale so InitSdk can pick up the host catalog.
    const onIntlReady = () => {
      notify(store.getState().settings?.locale || "zh_CN");
    };
    intlReadyListeners.add(onIntlReady);
    return {
      get locale() {
        return store.getState().settings?.locale || "zh_CN";
      },
      t(key: string, values?: Record<string, string | number>): string {
        const intl = integration.intl;
        if (!intl) return key;
        try {
          return intl.formatMessage({ id: key, defaultMessage: key }, values);
        } catch {
          return key;
        }
      },
      getMessages(): Record<string, string> {
        const intl = integration.intl;
        // IntlShape.messages is the catalog passed to the host's IntlProvider.
        // Return a shallow copy so callers can safely merge without mutating
        // the host's internal state.
        if (!intl || !intl.messages) return {};
        return { ...(intl.messages as Record<string, string>) };
      },
      onChange(cb): Disposable {
        listeners.add(cb);
        return {
          dispose: () => {
            listeners.delete(cb);
          },
        };
      },
    };
  })();
  return { toast, modal, theme: themeApi, i18n: i18nApi };
}

function buildCommandsApi(pluginId: string): CommandsApi {
  return {
    register(id, handler): Disposable {
      return registerCommand(pluginId, id, handler);
    },
    execute<T = unknown>(id: string, ...args: unknown[]): Promise<T> {
      return executeCommand<T>(id, ...args);
    },
  };
}

function buildStoreApi(): StoreApi {
  return {
    select<T>(selector: (state: unknown) => T): T {
      return selector(store.getState());
    },
    subscribe<T>(
      selector: (state: unknown) => T,
      cb: (value: T) => void,
    ): Disposable {
      let last = selector(store.getState());
      const un = store.subscribe(() => {
        const curr = selector(store.getState());
        if (curr !== last) {
          last = curr;
          try {
            cb(curr);
          } catch {
            /* ignore */
          }
        }
      });
      return { dispose: () => un() };
    },
  };
}

function buildContributionsApi(
  pluginId: string,
  pluginName?: string,
): ContributionsApi {
  return {
    registerActivityBarItem(def: ActivityBarItemDef): Disposable {
      const itemWithPluginName: ActivityBarItemDef = {
        ...def,
        pluginName: def.pluginName || pluginName,
      };
      return registerActivityBarItem(pluginId, itemWithPluginName);
    },
    registerPrimarySidebar(render: () => React.ReactNode): Disposable {
      return registerSidebarView(pluginId, "primary", {
        id: `${pluginId}.primarySidebar`,
        title: pluginName || pluginId,
        render,
      });
    },
    registerSidebarView(slot: SidebarSlot, def: SidebarViewDef): Disposable {
      // Secondary sidebar is reserved for chat — disallow writes there.
      if (slot === "secondary") {
        // eslint-disable-next-line no-console
        console.warn(
          `[fatNotes] Plugin ${pluginId} tried to register on secondary sidebar (reserved for chat); ignored.`,
        );
        return { dispose() {} };
      }
      return registerSidebarView(pluginId, slot, def);
    },
    registerPanelTab(def: PanelTabDef): Disposable {
      return registerPanelTab(pluginId, def);
    },
    registerFooterItem(def: FooterItemDef): Disposable {
      return registerFooterItem(pluginId, def);
    },
    registerRoutePage(def: RoutePageDef): Disposable {
      return registerRoutePage(pluginId, def);
    },
    registerWorkbenchPage(def: WorkbenchPageDef): Disposable {
      return registerWorkbenchPage(pluginId, def);
    },
    registerBlockType(def: BlockTypeDef): Disposable {
      return registerBlockType(pluginId, def);
    },
    registerBlockCategory(def: import("./types").BlockCategoryDef): Disposable {
      return registerBlockCategory(pluginId, def);
    },
    registerBlockDisplayConfig(def: BlockDisplayConfigDef): Disposable {
      return registerBlockDisplayConfig(pluginId, def);
    },
    registerFlowNodeType(
      def: import("./types").PluginFlowNodeTypeDef,
    ): Disposable {
      return registerFlowNodeType(pluginId, def);
    },
    registerAiSettingsSection(
      def: import("./types").PluginAiSettingsSectionDef,
    ): Disposable {
      return registerAiSettingsSection(pluginId, def);
    },
    registerSettingsPage(def: SettingsPageDef): Disposable {
      return registerSettingsPage(pluginId, def);
    },
    registerSearchProvider(def: SearchProviderDef): Disposable {
      return registerSearchProvider(pluginId, def);
    },
    registerMenu(target: string, items: MenuItemDef[]): Disposable {
      return registerMenu(pluginId, target, items);
    },
    registerHideSecondarySidebar(): Disposable {
      return registerHideSecondarySidebar(pluginId);
    },
    registerHidePanel(): Disposable {
      return registerHidePanel(pluginId);
    },
  };
}

function buildEventsApi(pluginId: string): EventsApi {
  return {
    on(name, cb): Disposable {
      return addEventListener(pluginId, name, cb);
    },
    emit(name, payload): void {
      emitEvent(name, payload);
    },
  };
}

function buildBackendApi(pluginId: string): BackendApi {
  return {
    async invoke<T = unknown>(
      handler: string,
      params?: Record<string, unknown>,
      timeout?: number,
    ): Promise<T> {
      const resp = await requests.post<T>("app/pluginBackend/invoke", {
        pluginId,
        handler,
        params: params || {},
        timeout,
      });
      if (!resp.isOk) throw new Error(resp.message || "backend invoke failed");
      return resp.data as T;
    },
    async isRunning(): Promise<boolean> {
      try {
        const resp = await requests.get<{ running: boolean }>(
          `app/pluginBackend/status/${pluginId}`,
        );
        return resp.isOk && !!(resp.data as { running: boolean })?.running;
      } catch {
        return false;
      }
    },
    async restart(): Promise<void> {
      const resp = await requests.post("app/pluginBackend/restart", {
        pluginId,
      });
      if (!resp.isOk) throw new Error(resp.message || "backend restart failed");
    },
  };
}

function buildPluginConfigApi(pluginId: string): PluginConfigApi {
  return {
    async get<T = Record<string, unknown>>(): Promise<T> {
      const resp = await requests.get<T>(
        `app/bespokePlugin/getBespokePluginConfig/${pluginId}`,
      );
      if (!resp.isOk)
        throw new Error(resp.message || "load plugin config failed");
      return (resp.data || ({} as T)) as T;
    },
    async set<T = Record<string, unknown>>(
      config: T,
      options?: { merge?: boolean },
    ): Promise<T> {
      const resp = await requests.post<T>(
        "app/bespokePlugin/setBespokePluginConfig",
        {
          pluginId,
          config: (config || {}) as Record<string, unknown>,
          merge: options?.merge !== false,
        },
      );
      if (!resp.isOk)
        throw new Error(resp.message || "save plugin config failed");
      return (resp.data || ({} as T)) as T;
    },
  };
}

/** Strip sensitive fields (apiKey) before handing models to plugins. */
function sanitizeModel(raw: unknown): AiModelItem {
  const m = (raw || {}) as Record<string, unknown>;
  return {
    id: String(m.id || ""),
    name: String(m.name || ""),
    model: m.model != null ? String(m.model) : undefined,
    url: m.url != null ? String(m.url) : undefined,
    supportImages:
      typeof m.supportImages === "boolean" ? m.supportImages : undefined,
    isDefault: typeof m.isDefault === "boolean" ? m.isDefault : undefined,
    apiType: m.apiType != null ? String(m.apiType) : undefined,
    customParams:
      m.customParams && typeof m.customParams === "object"
        ? (m.customParams as Record<string, unknown>)
        : undefined,
  };
}

function buildAiApi(): AiApi {
  return {
    async getModels(): Promise<AiModelItem[]> {
      const resp = await requests.get<unknown[]>("app/ai/getModels");
      if (!resp.isOk) throw new Error(resp.message || "load models failed");
      return Array.isArray(resp.data) ? resp.data.map(sanitizeModel) : [];
    },
    async getModel(id: string): Promise<AiModelItem | null> {
      const resp = await requests.post<unknown>("app/ai/getModel", { id });
      if (!resp.isOk) throw new Error(resp.message || "load model failed");
      return resp.data ? sanitizeModel(resp.data) : null;
    },
    async chat(input: AiChatInput): Promise<AiChatResult> {
      const resp = await requests.post<AiChatResult>("app/ai/chat", input);
      if (!resp.isOk) throw new Error(resp.message || "ai chat failed");
      return (resp.data || {}) as AiChatResult;
    },
    async getKnowledgeBases(): Promise<AiKnowledgeBaseItem[]> {
      const resp = await requests.get<AiKnowledgeBaseItem[]>(
        "app/ai/getKnowledgeBases",
      );
      if (!resp.isOk)
        throw new Error(resp.message || "load knowledge bases failed");
      return Array.isArray(resp.data) ? resp.data : [];
    },
    async getMcpTools(): Promise<AiMcpToolItem[]> {
      const resp = await requests.get<AiMcpToolItem[]>("app/ai/getMcpTools");
      if (!resp.isOk) throw new Error(resp.message || "load mcp tools failed");
      return Array.isArray(resp.data) ? resp.data : [];
    },
    async getSkills(): Promise<AiSkillItem[]> {
      const resp = await requests.get<AiSkillItem[]>("app/ai/getSkills");
      if (!resp.isOk) throw new Error(resp.message || "load skills failed");
      return Array.isArray(resp.data) ? resp.data : [];
    },
  };
}

function normalizeUniqueKey(uniqueKey: string): string {
  const key = String(uniqueKey || "").trim();
  return key.replace(/[^a-zA-Z0-9._-]/g, "_");
}

function buildPluginBoardsApi(pluginId: string): PluginBoardsApi {
  const resolveBoardId = (
    key: string,
    config?: Record<string, unknown>,
  ): string => {
    return String(config?.boardId || `plugin:${pluginId}:${key}`);
  };

  const getBoardConfig = async (
    uniqueKey: string,
  ): Promise<Record<string, unknown>> => {
    const key = normalizeUniqueKey(uniqueKey);
    if (!key) throw new Error("uniqueKey is required");
    const resp = await requests.get<Record<string, unknown>>(
      `app/bespokePlugin/getBespokePluginBoardConfig/${pluginId}/${key}`,
    );
    if (!resp.isOk)
      throw new Error(resp.message || "load plugin board config failed");
    return (resp.data || {}) as Record<string, unknown>;
  };

  const setBoardConfig = async <T = Record<string, unknown>>(
    uniqueKey: string,
    config: T,
    options?: { merge?: boolean },
  ): Promise<T> => {
    const key = normalizeUniqueKey(uniqueKey);
    if (!key) throw new Error("uniqueKey is required");
    const resp = await requests.post<T>(
      "app/bespokePlugin/setBespokePluginBoardConfig",
      {
        pluginId,
        uniqueKey: key,
        config: (config || {}) as Record<string, unknown>,
        merge: options?.merge !== false,
      },
    );
    if (!resp.isOk)
      throw new Error(resp.message || "save plugin board config failed");
    return (resp.data || ({} as T)) as T;
  };

  const getDependencies = async (
    uniqueKey: string,
  ): Promise<PluginBoardDependency[]> => {
    const key = normalizeUniqueKey(uniqueKey);
    if (!key) throw new Error("uniqueKey is required");
    const resp = await requests.get<PluginBoardDependency[]>(
      `app/bespokePlugin/getBespokePluginBoardDependencies/${pluginId}/${key}`,
    );
    if (!resp.isOk) {
      throw new Error(resp.message || "load plugin board dependencies failed");
    }
    return Array.isArray(resp.data) ? resp.data : [];
  };

  const setDependencies = async (
    uniqueKey: string,
    dependencies: PluginBoardDependency[],
    options?: { merge?: boolean },
  ): Promise<PluginBoardDependency[]> => {
    const key = normalizeUniqueKey(uniqueKey);
    if (!key) throw new Error("uniqueKey is required");
    const resp = await requests.post<PluginBoardDependency[]>(
      "app/bespokePlugin/setBespokePluginBoardDependencies",
      {
        pluginId,
        uniqueKey: key,
        dependencies: Array.isArray(dependencies) ? dependencies : [],
        merge: options?.merge !== false,
      },
    );
    if (!resp.isOk) {
      throw new Error(resp.message || "save plugin board dependencies failed");
    }
    return Array.isArray(resp.data) ? resp.data : [];
  };

  const getBoardDetail = async <TBlock = unknown>(
    uniqueKey: string,
  ): Promise<PluginBoardDetail<TBlock>> => {
    const key = normalizeUniqueKey(uniqueKey);
    if (!key) throw new Error("uniqueKey is required");
    const [config, dependencies] = await Promise.all([
      getBoardConfig(key),
      (async () => {
        try {
          return await getDependencies(key);
        } catch {
          return [] as PluginBoardDependency[];
        }
      })(),
    ]);
    const boardId = resolveBoardId(key, config);
    try {
      const boardResp = await requests.post<Blocksboard.Details>(
        "app/board/fetchBoard",
        { id: boardId },
      );
      if (boardResp.isOk && boardResp.data) {
        return {
          boardId,
          uniqueKey: key,
          name: String(boardResp.data.name || config?.boardName || key),
          type: String(boardResp.data.type || "dashboard"),
          blocks: Array.isArray(boardResp.data.blocks)
            ? (boardResp.data.blocks as TBlock[])
            : [],
          config,
          dependencies,
        };
      }
    } catch {
      // fall through to an empty board payload
    }
    return {
      boardId,
      uniqueKey: key,
      name: String(config?.boardName || key),
      type: String(config?.type || "dashboard"),
      blocks: [],
      config,
      dependencies,
    };
  };

  const saveBoardDetail = async <TBlock = unknown>(
    uniqueKey: string,
    input: PluginBoardSaveInput<TBlock>,
  ): Promise<PluginBoardDetail<TBlock>> => {
    const key = normalizeUniqueKey(uniqueKey);
    if (!key) throw new Error("uniqueKey is required");
    const config = await getBoardConfig(key);
    const boardId = resolveBoardId(key, config);
    const name = String(input?.name || config?.boardName || key);
    const type = String(input?.type || config?.type || "dashboard");
    const blocks = Array.isArray(input?.blocks) ? input.blocks : [];
    const resp = await requests.post<Blocksboard.Details>(
      "app/board/editBoard",
      {
        id: boardId,
        name,
        type,
        blocks,
      },
    );
    if (!resp.isOk) {
      throw new Error(resp.message || "save plugin board failed");
    }
    const nextConfig = {
      ...config,
      boardId,
      uniqueKey: key,
      pluginId,
      boardName: name,
      type,
      updatedAt: Date.now(),
    };
    const savedConfig = await setBoardConfig(key, nextConfig, { merge: true });
    return {
      boardId,
      uniqueKey: key,
      name,
      type,
      blocks,
      config: savedConfig,
      dependencies: await getDependencies(key),
    };
  };

  const ensureBoardBlock = (
    key: string,
    block: PluginBoardBlockInput,
  ): PluginBoardBlockInput => {
    const nextBlock = { ...block };
    nextBlock.boardId = resolveBoardId(key);
    nextBlock.reqParams =
      nextBlock.reqParams && typeof nextBlock.reqParams === "object"
        ? nextBlock.reqParams
        : {};
    nextBlock.properties =
      nextBlock.properties && typeof nextBlock.properties === "object"
        ? nextBlock.properties
        : {};
    nextBlock.layout =
      nextBlock.layout && typeof nextBlock.layout === "object"
        ? nextBlock.layout
        : { x: 0, y: 0, w: 8, h: 6 };
    return nextBlock;
  };

  return {
    async getBoard<T = Record<string, unknown>>(uniqueKey: string): Promise<T> {
      const data = await getBoardConfig(uniqueKey);
      return (data || ({} as T)) as T;
    },
    async setBoard<T = Record<string, unknown>>(
      uniqueKey: string,
      config: T,
      options?: { merge?: boolean },
    ): Promise<T> {
      return setBoardConfig(uniqueKey, config, options);
    },
    async getDependencies(uniqueKey: string): Promise<PluginBoardDependency[]> {
      return getDependencies(uniqueKey);
    },
    async getBoardBlocks(uniqueKey: string): Promise<unknown[]> {
      const detail = await getBoardDetail(uniqueKey);
      return Array.isArray(detail.blocks) ? detail.blocks : [];
    },
    async getBoardDetail<TBlock = unknown>(
      uniqueKey: string,
    ): Promise<PluginBoardDetail<TBlock>> {
      return getBoardDetail<TBlock>(uniqueKey);
    },
    async setDependencies(
      uniqueKey: string,
      dependencies: PluginBoardDependency[],
      options?: { merge?: boolean },
    ): Promise<PluginBoardDependency[]> {
      return setDependencies(uniqueKey, dependencies, options);
    },
    async addConfigCard(
      uniqueKey: string,
      options?: {
        title?: string;
        type?: string;
        layout?: { x?: number; y?: number; w?: number; h?: number };
        dependencies?: PluginBoardDependency[];
      },
    ): Promise<Record<string, unknown>> {
      const key = normalizeUniqueKey(uniqueKey);
      if (!key) throw new Error("uniqueKey is required");
      const detail = await getBoardDetail<Block.Item>(key);
      const currentBoardId = detail.boardId;
      const existing: {
        name?: string;
        type?: string;
        blocks?: Block.Item[];
      } = {
        name: detail.name || options?.title || key,
        type: detail.type || "dashboard",
        blocks: Array.isArray(detail.blocks) ? detail.blocks : [],
      };
      const blocks = Array.isArray(existing?.blocks) ? existing.blocks : [];
      const layout = options?.layout || {};
      const nextId = `new_${Date.now()}`;
      const newBlock = blockUtils.createNewBlock(
        {
          i: nextId,
          x: Number.isFinite(layout.x as number) ? Number(layout.x) : 0,
          y: Number.isFinite(layout.y as number)
            ? Number(layout.y)
            : blocks.length * 2,
          w: Number.isFinite(layout.w as number) ? Number(layout.w) : 8,
          h: Number.isFinite(layout.h as number) ? Number(layout.h) : 6,
        },
        options?.type || BlockType.text,
        currentBoardId,
      );
      if (options?.title && newBlock?.options?.text) {
        newBlock.title = options.title;
        newBlock.options.text.content = options.title;
      }
      const editResp = await requests.post<Blocksboard.Details>(
        "app/board/editBoard",
        {
          id: currentBoardId,
          name: existing?.name || key,
          type: existing?.type || "board",
          blocks: blocks.concat(newBlock),
        },
      );
      if (!editResp.isOk) {
        throw new Error(
          editResp.message || "save board with new config card failed",
        );
      }
      const nextBoardConfig = {
        ...detail.config,
        boardId: currentBoardId,
        uniqueKey: key,
        pluginId,
        boardName: existing?.name || key,
        updatedAt: Date.now(),
      };
      await this.setBoard(key, nextBoardConfig, { merge: true });
      if (
        Array.isArray(options?.dependencies) &&
        options?.dependencies?.length
      ) {
        await this.setDependencies(key, options.dependencies, { merge: true });
      }
      return {
        boardId: currentBoardId,
        blockId: newBlock.id,
        uniqueKey: key,
      };
    },
    async saveBoardDetail<TBlock = unknown>(
      uniqueKey: string,
      input: PluginBoardSaveInput<TBlock>,
    ): Promise<PluginBoardDetail<TBlock>> {
      return saveBoardDetail(uniqueKey, input);
    },
    async createBlock<T = Record<string, unknown>>(
      uniqueKey: string,
      block: PluginBoardBlockInput,
    ): Promise<T> {
      const key = normalizeUniqueKey(uniqueKey);
      if (!key) throw new Error("uniqueKey is required");
      const resp = await requests.post<T>(
        "app/block/addBlock",
        ensureBoardBlock(key, block),
      );
      if (!resp.isOk) {
        throw new Error(resp.message || "create plugin board block failed");
      }
      return (resp.data || ({} as T)) as T;
    },
    async updateBlock<T = Record<string, unknown>>(
      uniqueKey: string,
      block: PluginBoardBlockInput,
    ): Promise<T> {
      const key = normalizeUniqueKey(uniqueKey);
      if (!key) throw new Error("uniqueKey is required");
      const resp = await requests.post<T>(
        "app/block/editBlock",
        ensureBoardBlock(key, block),
      );
      if (!resp.isOk) {
        throw new Error(resp.message || "update plugin board block failed");
      }
      return (resp.data || ({} as T)) as T;
    },
    async deleteBlock(uniqueKey: string, blockId: string): Promise<void> {
      const key = normalizeUniqueKey(uniqueKey);
      if (!key) throw new Error("uniqueKey is required");
      const resp = await requests.post("app/block/deleteBlock", {
        id: blockId,
        boardId: resolveBoardId(key),
      });
      if (!resp.isOk && !isComponentMissingMessage(resp.message)) {
        throw new Error(resp.message || "delete plugin board block failed");
      }
    },
  };
}

// ── ThinkFlow host adapter ────────────────────────────────────────────────
//
// The SDK exposes `sdk.remoteComponents.ThinkFlow` as a generic flow
// editor/runner. Internally the host uses `BlockFlow`, which requires a
// fully-populated `LogicFlow.Flow` (with `mode`, `orient`, `zoomType`,
// `version`, ...) plus a structured `Block.FlowStyle` / `Block.FlowToolbar`.
// Plugins only see the loose `ThinkFlowComponentProps` shape, so this adapter
// fills in the host-specific defaults and bridges the callback signatures.

const THINK_FLOW_DEFAULT_FLOW: LogicFlow.Flow = {
  id: "",
  version: "0.0.1",
  mode: "card",
  orient: "horizontal",
  zoomType: "auto",
  zoom: 100,
  nodes: [],
  lines: [],
};

const THINK_FLOW_DEFAULT_TOOLBAR: Block.FlowToolbar = {
  show: true,
  showMode: "hover",
  bgColor: "#ffffff",
  position: "bottom",
  showShadow: true,
  radius: { all: 10 },
  border: [],
  padding: { top: 4, bottom: 4, left: 8, right: 8 },
};

const THINK_FLOW_DEFAULT_STYLE: Block.FlowStyle = {
  line: {
    routeType: "smooth",
    color: "#A2B1C3",
    lineStyle: "solid",
    hoverColor: "#006aff",
    hoverStyle: "none",
    fromDotColor: "#c1c1c1",
    fromDotHoverColor: "#006aff",
    toDotColor: "#c1c1c1",
    toDotHoverColor: "#006aff",
    fromDotShape: "circle",
    toDotShape: "circle",
    fromDotSize: 8,
    toDotSize: 8,
    fromDotHoverSize: 16,
    toDotHoverSize: 16,
  },
  card: {
    bgColor: "white",
    showShadow: true,
    radius: { all: 8 },
    border: [],
    padding: { all: 0 },
  },
  running: {
    lineColor: "green",
    lineType: "dash",
    lineAnimation: "dashMove",
    cardBorderColor: "green",
    errorColor: "red",
  },
};

const THINK_FLOW_CATEGORIES_SORT = [
  "think",
  "logic",
  "flow",
  "inAndOut",
  "data",
  "spider",
  "basic",
  "msg",
  "static",
  "screen",
  "mouse",
  "keyboard",
  "browser",
  "clipboard",
  "media",
  "system",
];

/**
 * Adapter component that bridges the SDK's `ThinkFlowComponentProps` contract
 * to the host's internal `BlockFlow` props. Renders inside the host React
 * tree, so Redux/Intl contexts are available.
 */
const ThinkFlowAdapter: React.FC<ThinkFlowComponentProps> = (props) => {
  const {
    flow,
    className,
    minHeight,
    showToolbar,
    inputs,
    autoRun,
    categoriesSort,
    onChange,
    onSave,
    onEndOutput,
    renderEndNodeExtra,
  } = props;

  const i18n = useI18n();

  const hostFlow = React.useMemo<LogicFlow.Flow>(() => {
    const incoming = (flow || {}) as Partial<LogicFlow.Flow>;
    return {
      ...THINK_FLOW_DEFAULT_FLOW,
      ...incoming,
      id:
        typeof incoming.id === "string" && incoming.id
          ? incoming.id
          : basic.uuid(),
      nodes: Array.isArray(incoming.nodes) ? incoming.nodes : [],
      lines: Array.isArray(incoming.lines) ? incoming.lines : [],
      mode: incoming.mode || THINK_FLOW_DEFAULT_FLOW.mode,
      orient: incoming.orient || THINK_FLOW_DEFAULT_FLOW.orient,
      zoomType: incoming.zoomType || THINK_FLOW_DEFAULT_FLOW.zoomType,
      zoom:
        typeof incoming.zoom === "number"
          ? incoming.zoom
          : THINK_FLOW_DEFAULT_FLOW.zoom,
      version: incoming.version || THINK_FLOW_DEFAULT_FLOW.version,
    };
  }, [flow]);

  const handleUpdateFlow = React.useCallback(
    (next: LogicFlow.Flow) => {
      // Forward the full host flow back to the plugin; the plugin can
      // persist whatever subset it cares about.
      onChange?.(next as unknown as FlowLike);
    },
    [onChange],
  );

  const handleSaveFlow = React.useCallback(async () => {
    if (onSave) {
      await onSave(hostFlow as unknown as FlowLike);
    }
  }, [onSave, hostFlow]);

  const handleEndOutput = React.useCallback(
    (output: unknown) => {
      if (!onEndOutput) return;
      const raw = (output || {}) as Record<string, unknown>;
      const result: FlowExecuteResult = {
        session_id:
          typeof raw.session_id === "string" ? raw.session_id : undefined,
        success: typeof raw.success === "boolean" ? raw.success : true,
        outputs:
          raw.outputs && typeof raw.outputs === "object"
            ? (raw.outputs as Record<string, unknown>)
            : {},
        error:
          typeof raw.error === "string" || raw.error === null
            ? (raw.error as string | null)
            : null,
        duration_ms:
          typeof raw.duration_ms === "number" ? raw.duration_ms : undefined,
        execution_path: Array.isArray(raw.execution_path)
          ? (raw.execution_path as string[])
          : undefined,
      };
      onEndOutput(result);
    },
    [onEndOutput],
  );

  // 将插件的 renderEndNodeExtra 适配为 EndNodeExtraRenderer。
  // 使用 useCallback 保持引用稳定，避免 EndNodeEdit 不必要的重渲染。
  // 传入的 flow 为宿主内部的 LogicFlow.Flow（已合并默认值），插件可
  // 自行读取 flow.flowRole 等字段决定渲染什么。
  const endNodeExtraRenderer = React.useCallback<EndNodeExtraRenderer>(
    (ctx) => {
      if (!renderEndNodeExtra) return null;
      return renderEndNodeExtra({ flow: ctx.flow as FlowLike });
    },
    [renderEndNodeExtra],
  );

  // AutoSizer inside BlockFlow needs a *definite* parent height —
  // `min-height` + `height: 100%` resolves to 0 when ancestors have no
  // explicit height, leaving the canvas blank. Use the minHeight value
  // as a concrete pixel height so the percentage-height chain works.
  const resolvedHeight =
    typeof minHeight === "number"
      ? minHeight
      : typeof minHeight === "string" && minHeight
        ? minHeight
        : 460;

  return React.createElement(
    "div",
    {
      className,
      style: {
        height: resolvedHeight,
        width: "100%",
      },
    },
    // 用 EndNodeExtraContext.Provider 包裹 BlockFlow，让 EndNodeEdit
    // 能通过 useContext 读取插件提供的渲染函数。这样不需要修改
    // BlockFlow → FlowEditDrawer → EndNodeEdit 的 props 传递链。
    React.createElement(
      EndNodeExtraContext.Provider,
      { value: endNodeExtraRenderer },
      React.createElement(BlockFlow, {
        flow: hostFlow,
        i18n,
        showToolbar: showToolbar !== false,
        flowToolbar: THINK_FLOW_DEFAULT_TOOLBAR,
        flowStyle: THINK_FLOW_DEFAULT_STYLE,
        onUpdateFlow: handleUpdateFlow,
        onSaveFlow: handleSaveFlow,
        inputs,
        autoRun,
        onEndOutput: handleEndOutput,
        // Allow plugins to override the node-category order (e.g. use the
        // etlDag/data-processing order instead of the Think-card default).
        categoriesSort:
          Array.isArray(categoriesSort) && categoriesSort.length > 0
            ? categoriesSort
            : THINK_FLOW_CATEGORIES_SORT,
      }),
    ),
  );
};

// ── VarInput host adapter ─────────────────────────────────────────────────
//
// The SDK exposes `sdk.remoteComponents.VarInput` as a mention-style variable
// input. Internally the host uses `EasyVarInput`, which has a
// `ChangeEvent`-style `onChange`. Plugins only see the loose `VarInputProps`
// shape (plain-string `onChange`), so these adapters bridge the signatures
// and strip host-only props (prefix, HighLightText deps) so the component is
// self-contained when rendered inside a plugin's IntlProvider.

const VarInputAdapter = ((props: VarInputProps) => {
  const { vars, value, onChange, placeholder, readOnly, className } = props;
  return React.createElement(EasyVarInput, {
    vars: (vars || []).map((v) => ({
      id: v.id,
      name: v.name,
      dataType: "string",
    })),
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      onChange?.(e?.target?.value ?? "");
    },
    placeholder,
    readOnly,
    className,
    autoSize: { minRows: 1, maxRows: 1 },
  });
}) as unknown as React.ComponentType<VarInputProps> & {
  TextArea: React.ComponentType<VarInputProps>;
};

VarInputAdapter.TextArea = ((props: VarInputProps) => {
  const { vars, value, onChange, placeholder, readOnly, className, autoSize } =
    props;
  return React.createElement(EasyVarInput.TextArea, {
    vars: (vars || []).map((v) => ({
      id: v.id,
      name: v.name,
      dataType: "string",
    })),
    value,
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      onChange?.(e?.target?.value ?? "");
    },
    placeholder,
    readOnly,
    className,
    autoSize: autoSize || { minRows: 2, maxRows: 6 },
  });
}) as unknown as React.ComponentType<VarInputProps>;

function buildRemoteComponentsApi(pluginId: string): RemoteComponentsApi {
  return {
    PluginBlockBox: (props) =>
      React.createElement(PluginBlockBox, {
        ...props,
        pluginId,
        blocks: props.blocks as Block.Item[] | undefined,
        boardApi: props.boardApi as
          | PluginBlockBoxBoardApi<Block.Item>
          | undefined,
      }),
    ThinkFlow: ThinkFlowAdapter,
    BlockConfigCommon: BlockConfigCommon as unknown as BlockConfigCommonApi,
    DataQueryCommon: DataQueryCommon as unknown as DataQueryCommonApi,
    FlowEditCommon: {
      useFlowNode,
      useI18n,
      useAppDispatch,
      useAppSelector,
      fetchAiConf,
      FlowNodeContext,
      FatForm,
      EasyVarInput,
      VarInput,
      Tip,
      Icon,
      EllipsisText,
      FatJsonEditor,
      IconType,
      requests,
      basic,
      ...FlowEditBase,
      // AI settings shared symbols (plugin-contributed AiSettingsPage sections)
      addKnowledgeBase,
      editKnowledgeBase,
      deleteKnowledgeBase,
      reorderKnowledgeBases,
      addOcr,
      editOcr,
      deleteOcr,
      reorderOcrs,
      setDefaultOcr,
      IconButton,
      AiSettingsEmpty,
      getServerBase,
      TIME_FORMAT,
    } as unknown as import("./types").FlowEditCommonApi,
    FlowNodeCommon:
      FlowNodeBase as unknown as import("./types").FlowNodeCommonApi,
    TimeSelector:
      TimeSelector as unknown as React.ComponentType<TimeSelectorProps>,
    UnitSelector:
      UnitSelector as unknown as React.ComponentType<UnitSelectorProps>,
    CronSelector:
      CronSelector as unknown as React.ComponentType<CronSelectorProps>,
    VarInput: VarInputAdapter,
  };
}

const ASSET_HOST_BASE = getServerBase() + "/app/asset";

function buildAssetApi(): AssetApi {
  return {
    async listCategories(): Promise<AssetCategory[]> {
      const resp = await requests.post<AssetCategory[]>("app/asset/categories");
      if (!resp.isOk)
        throw new Error(resp.message || "load asset categories failed");
      return Array.isArray(resp.data) ? resp.data : [];
    },
    async saveCategory(
      category: Partial<AssetCategory>,
    ): Promise<AssetCategory> {
      const resp = await requests.post<AssetCategory>(
        "app/asset/category",
        category || {},
      );
      if (!resp.isOk)
        throw new Error(resp.message || "save asset category failed");
      return (resp.data || {}) as AssetCategory;
    },
    async deleteCategory(id: string): Promise<void> {
      const resp = await requests.post("app/asset/category/delete", { id });
      if (!resp.isOk)
        throw new Error(resp.message || "delete asset category failed");
    },
    async list(query: AssetListQuery): Promise<AssetListResult> {
      const resp = await requests.post<AssetListResult>("app/asset/list", {
        category_id: query?.category_id,
        file_type: query?.file_type,
        keyword: query?.keyword,
        tags: query?.tags,
        page: query?.page ?? 1,
        page_size: query?.page_size ?? 50,
      });
      if (!resp.isOk) throw new Error(resp.message || "load asset list failed");
      const data = (resp.data || {}) as AssetListResult;
      return {
        list: Array.isArray(data.list) ? data.list : [],
        total: Number.isFinite(data.total) ? data.total : 0,
      };
    },
    async upload(input: AssetUploadInput): Promise<void> {
      const formData = new FormData();
      formData.append("category_id", input.category_id);
      if (input.target_folder) {
        formData.append("target_folder", input.target_folder);
      }
      const filename =
        input.filename ||
        (input.file instanceof File ? input.file.name : `upload_${Date.now()}`);
      formData.append("file", input.file, filename);
      const resp = await requests.post("app/asset/upload", formData);
      if (!resp.isOk) throw new Error(resp.message || "asset upload failed");
    },
    async refresh(category_id?: string): Promise<AssetRevision> {
      const resp = await requests.post<AssetRevision>(
        "app/asset/refresh",
        category_id ? { category_id } : {},
      );
      if (!resp.isOk) throw new Error(resp.message || "asset refresh failed");
      return (resp.data || { revision: 0 }) as AssetRevision;
    },
    async getRevision(category_id?: string): Promise<AssetRevision> {
      const resp = await requests.post<AssetRevision>(
        "app/asset/revision",
        category_id ? { category_id } : {},
      );
      if (!resp.isOk)
        throw new Error(resp.message || "load asset revision failed");
      return (resp.data || { revision: 0 }) as AssetRevision;
    },
    async delete(guid: string): Promise<void> {
      const resp = await requests.post("app/asset/delete", { guid });
      if (!resp.isOk) throw new Error(resp.message || "delete asset failed");
    },
    async rename(guid: string, new_name: string): Promise<void> {
      const resp = await requests.post("app/asset/rename", { guid, new_name });
      if (!resp.isOk) throw new Error(resp.message || "rename asset failed");
    },
    async update(guid: string, payload: AssetUpdateInput): Promise<void> {
      const resp = await requests.put(`app/asset/${guid}`, payload || {});
      if (!resp.isOk) throw new Error(resp.message || "update asset failed");
    },
    async copy(guid: string): Promise<void> {
      const resp = await requests.post("app/asset/copy", { guid });
      if (!resp.isOk) throw new Error(resp.message || "copy asset failed");
    },
    async cut(guid: string): Promise<void> {
      const resp = await requests.post("app/asset/cut", { guid });
      if (!resp.isOk) throw new Error(resp.message || "cut asset failed");
    },
    async paste(input: AssetPasteInput): Promise<{ copied: number }> {
      const resp = await requests.post<{ copied: number }>("app/asset/paste", {
        category_id: input.category_id,
        target_folder: input.target_folder,
      });
      if (!resp.isOk) throw new Error(resp.message || "paste asset failed");
      return (resp.data || { copied: 0 }) as { copied: number };
    },
    async createFolder(input: AssetCreateFolderInput): Promise<void> {
      const resp = await requests.post("app/asset/new_folder", {
        category_id: input.category_id,
        target_folder: input.target_folder,
        folder_name: input.folder_name,
      });
      if (!resp.isOk)
        throw new Error(resp.message || "create asset folder failed");
    },
    async move(guid: string, target_folder: string): Promise<void> {
      const resp = await requests.post("app/asset/move", {
        guid,
        target_folder,
      });
      if (!resp.isOk) throw new Error(resp.message || "move asset failed");
    },
    previewUrl(filePath: string): string {
      return `${ASSET_HOST_BASE}/preview?filePath=${encodeURIComponent(
        filePath || "",
      )}`;
    },
  };
}

// ── Time utilities API ────────────────────────────────────────────────────
//
// Exposes the host's time helpers so plugins can convert rTime tokens
// (e.g. "/d", "-15m") produced by `sdk.remoteComponents.TimeSelector` into
// concrete `startTime`/`endTime` strings in the host's `TIME_FORMAT`
// ("YYYY-MM-DD HH:mm:ss"). The query API (`app/query/getData`) expects
// times in this format — passing ISO strings will silently fail to filter.
function buildTimeApi(): TimeApi {
  return {
    /**
     * Standard time format used by the host's query API.
     * Example: "2026-07-18 00:00:00".
     */
    TIME_FORMAT: timeUtils.TIME_FORMAT,
    /**
     * Convert an rTime token (e.g. "/d", "-15m", "-1d/d ~ /d") into a
     * `[startTime, endTime]` pair formatted as `TIME_FORMAT` strings.
     * Returns `null` for unknown / Chinese-containing values.
     *
     * Mirrors the host's internal `time.parseShortcutValue` used by the
     * blockEdit reducer when the user picks a quick range.
     */
    parseShortcutValue: (value?: string) =>
      timeUtils.parseShortcutValue(value) as [string, string] | null,
  };
}

// ── Router API ────────────────────────────────────────────────────────────
//
// The host exposes a per-plugin in-memory router to bespoke plugins. Plugins
// register route pages through `sdk.contributions.registerRoutePage()` for
// host-side visibility (breadcrumbs, global navigation). Navigation itself
// goes through this API: each plugin keeps its own history stack and only
// its subscribers are notified. Each plugin's WorkbenchPage reads
// `getCurrent()` (or subscribes via `onChange()`) to decide which of its
// own route pages to render.
function buildRouterApi(pluginId: string): RouterApi {
  return {
    navigate(path: string, params?: Record<string, unknown>): void {
      routerNavigate(pluginId, path, params);
    },
    replace(path: string, params?: Record<string, unknown>): void {
      routerReplace(pluginId, path, params);
    },
    back(): void {
      routerBack(pluginId);
    },
    getCurrent() {
      return routerGetCurrent(pluginId);
    },
    onChange(cb) {
      return routerSubscribe(pluginId, cb);
    },
  };
}

export function createSdk(
  pluginId: string,
  pluginName?: string,
): FatNotesPluginSDK {
  return {
    host: integration.host,
    pluginId,
    dataSource: buildDataSourceApi(),
    query: buildQueryApi(),
    mutation: buildMutationApi(),
    ui: buildUiApi(),
    commands: buildCommandsApi(pluginId),
    store: buildStoreApi(),
    contributions: buildContributionsApi(pluginId, pluginName),
    events: buildEventsApi(pluginId),
    backend: buildBackendApi(pluginId),
    config: buildPluginConfigApi(pluginId),
    flow: buildFlowApi(),
    boards: buildPluginBoardsApi(pluginId),
    remoteComponents: buildRemoteComponentsApi(pluginId),
    time: buildTimeApi(),
    ai: buildAiApi(),
    asset: buildAssetApi(),
    router: buildRouterApi(pluginId),
  };
}

installBlockConfigDocSync();
