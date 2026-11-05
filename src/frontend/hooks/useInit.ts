import { set } from "lodash";
import { useEventListener, useSafeState } from "ahooks";
import { requests, basic, urlPath } from "utils";
import { getServerWsBase } from "@/utils/serverInfo";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { initLayout, maxWin } from "reducers/frame/frameSlice";
import { onNavigate } from "reducers/router/routerSlice";
import { onLoadDatabases } from "reducers/frame/dbSlice";
import { onLoadCatalogs } from "reducers/book/bookSlice";
import { onLoadDataSources } from "reducers/block/dsSlice";
import { onLoadUnits } from "reducers/frame/unitSlice";
import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { onAddToEventItems } from "reducers/frame/eventSlice";
import { fetchAiConf } from "reducers/settings/aiSlice";
import {
  fetchBigScreen,
  fetchFileExport,
  fetchComponentStyle,
  fetchRecommendColors,
  fetchShowEventLinkLines,
} from "reducers/settings/settingsSlice";
import { fetchAddBarLayouts } from "reducers/settings/componentConfSlice";
import { loadActiveApps } from "reducers/app/appSlice";
import {
  loadActiveBespokePlugins,
  pollDevPluginVersions,
} from "reducers/extension/bespokePluginSlice";
import { onRefreshQueries } from "reducers/search/searchSlice";
import { bumpCatalogRevision } from "reducers/extension/extensionSlice";
import {
  onAppendOutputEntry,
  HOST_OUTPUT_CHANNEL_ID,
  OutputLogLevel,
} from "reducers/frame/outputSlice";
import { onScheduledFlowEvent } from "reducers/flow/flowSlice";
import { onFetchBoard } from "reducers/board/boardSlice";

// Patch the global console ONCE so host and plugin-frontend console calls
// appear in the Output panel's "Application" channel. We keep the originals
// intact so existing devtools logging is not broken.
interface ConsoleLike {
  log?: (...args: unknown[]) => void;
  info?: (...args: unknown[]) => void;
  warn?: (...args: unknown[]) => void;
  error?: (...args: unknown[]) => void;
  debug?: (...args: unknown[]) => void;
  trace?: (...args: unknown[]) => void;
}

type ConsolePatchSink = (
  level: OutputLogLevel,
  source: string,
  message: string,
) => void;

let _consoleSink: ConsolePatchSink | null = null;
let _consolePatched = false;

const MAX_OUTPUT_ARG_LEN = 4000;

const formatConsoleValue = (v: unknown): string => {
  if (typeof v === "string") return v;
  if (v instanceof Error) return v.stack || v.message;
  if (v && typeof v === "object") {
    const rec = v as Record<string, unknown>;
    // react-redux stability/identity checks pass { state, selected, ... }.
    // Never dump the whole store into the Output panel.
    if ("stack" in rec && ("selected" in rec || "state" in rec)) {
      const selected = rec.selected;
      const kind = Array.isArray(selected) ? "array" : typeof selected;
      const stack = typeof rec.stack === "string" ? rec.stack : "";
      return `[selector debug] selected=${kind}${stack ? `\n${stack}` : ""}`;
    }
  }
  try {
    const json = JSON.stringify(v);
    if (json.length > MAX_OUTPUT_ARG_LEN) {
      return `${json.slice(0, MAX_OUTPUT_ARG_LEN)}… (${json.length} chars)`;
    }
    return json;
  } catch {
    return String(v);
  }
};

const formatConsoleArgs = (args: unknown[]): string =>
  args.map(formatConsoleValue).join(" ");

// Routine plugin activate/deactivate traces (style sweep, "plugin loaded",
// dev refresh). They stay in DevTools for Module Federation debugging, but
// each reload emits several lines and they crowd out the Application channel.
const PLUGIN_LIFECYCLE_LOG =
  /^\[fatNotes\] (?:injected (?:styles|scripts) swept |plugin loaded:|backend-only plugin loaded:|refreshBespokePlugin start:|refreshBespokePlugin got entryUrl:|dev plugin \S+ version changed:)/;

const omitPluginLifecycleLog = (
  level: OutputLogLevel,
  message: string,
): boolean => {
  if (level === "warning" || level === "error") return false;
  return PLUGIN_LIFECYCLE_LOG.test(message);
};

const patchConsoleOnce = (sink: ConsolePatchSink): void => {
  _consoleSink = sink;
  if (_consolePatched || typeof window === "undefined") return;
  const target = window.console as ConsoleLike;
  if (!target) return;
  _consolePatched = true;
  const levels: Array<{
    method: keyof ConsoleLike;
    level: OutputLogLevel;
  }> = [
    { method: "log", level: "info" },
    { method: "info", level: "info" },
    { method: "warn", level: "warning" },
    { method: "error", level: "error" },
    { method: "debug", level: "debug" },
    { method: "trace", level: "trace" },
  ];
  for (const { method, level } of levels) {
    const original = target[method];
    if (typeof original !== "function") continue;
    target[method] = function patched(...args: unknown[]) {
      try {
        _consoleSink?.(level, `console.${method}`, formatConsoleArgs(args));
      } catch {
        /* swallow — must never break caller */
      }
      return original.apply(target, args);
    } as typeof original;
  }
};

// 全局公用方法初始化hook
const useInit = (options?: { enabled?: boolean }) => {
  const enabled = options?.enabled ?? true;
  const dispatch = useAppDispatch();
  const didInitRef = useRef(false);

  useEffect(() => {
    set(window, "$", {
      ...window.$,
      open: urlPath.open,
      push: urlPath.push,
      toKey: basic.toKey,
      get: requests.get,
      post: requests.post,
      put: requests.put,
      delete: requests.delete,
      postStream: requests.postStream,
    });

    if (!enabled || didInitRef.current) return;
    didInitRef.current = true;
    // Install the console interceptor before dispatching any work so host
    // startup logs are captured too.
    patchConsoleOnce((level, source, message) => {
      if (omitPluginLifecycleLog(level, message)) return;
      // Defer Redux updates so console.warn/error during React render
      // (e.g. antd deprecation warnings) do not trigger
      // "Cannot update a component while rendering a different component".
      queueMicrotask(() => {
        dispatch(
          onAppendOutputEntry({
            channelId: HOST_OUTPUT_CHANNEL_ID,
            channelName: "Application",
            kind: "host",
            entry: { level, source, message },
          }),
        );
      });
    });
    dispatch(initLayout());
    dispatch(onLoadCatalogs({ noLoading: false }));
    dispatch(onLoadDatabases());
    dispatch(onLoadDataSources());
    dispatch(onLoadUnits());
    dispatch(fetchAiConf());
    dispatch(fetchRecommendColors());
    dispatch(fetchComponentStyle());
    dispatch(fetchShowEventLinkLines());
    dispatch(fetchBigScreen());
    dispatch(fetchFileExport());
    dispatch(fetchAddBarLayouts());
    dispatch(loadActiveApps());
    dispatch(loadActiveBespokePlugins());
    dispatch(onRefreshQueries());

    (async () => {
      try {
        const mod = await import("@ant-design/icons");
        const names = Object.keys(mod).filter(
          (k) =>
            k.endsWith("Outlined") ||
            k.endsWith("Filled") ||
            k.endsWith("TwoTone"),
        );
        await requests.post("/app/componentConf/icons/ensureBuiltins", {
          names,
        });
      } catch (e) {}
    })();
  }, [dispatch, enabled]);

  useEventListener("contextmenu", (e) => {
    e.preventDefault();
  });

  // Poll dev-mode bespoke plugins for changes so edits in their dist folder
  // trigger an automatic reload of the plugin.
  const hasDevPlugins = useAppSelector((state) =>
    (state.bespokePlugin?.plugins || []).some(
      (p) => (p.devMode || p.dev) === true,
    ),
  );
  useEffect(() => {
    if (!enabled || !hasDevPlugins) return;
    // Poll faster than a typical webpack-watch rebuild (~1s) so the user sees
    // their edits within a second of save completing.
    const timer = window.setInterval(() => {
      dispatch(pollDevPluginVersions());
    }, 3000);
    return () => {
      window.clearInterval(timer);
    };
  }, [dispatch, enabled, hasDevPlugins]);
  const [reconnectTriger, setReconnect] = useSafeState(0);
  const [clientId] = useMemo(() => {
    return ["page_" + basic.uuid(6)];
  }, []);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const ws = new WebSocket(
      getServerWsBase() + "/app/msg/connect/" + clientId + "/ws",
    );
    wsRef.current = ws;

    ws.onmessage = (event) => {
      const fontMessage: EventAction.FrontMessage = JSON.parse(event.data);
      if (fontMessage.type === "blockEvent") {
        dispatch(onAddToEventItems(fontMessage.items));
      } else if (fontMessage.type === "routeEvent") {
        const { targetType, targetId, params } = (fontMessage as any).data;
        dispatch(onNavigate({ targetType, targetId, params }));
      } else if (fontMessage.type === "refreshResource") {
        const keys = fontMessage.keys || [];
        keys.forEach((key) => {
          if (key === "refresh_catalogs") {
            // 刷新文件管理器（目录列表）
            dispatch(onLoadCatalogs({ noLoading: true }));
          } else if (key === "refresh_bespoke_plugins") {
            dispatch(loadActiveBespokePlugins());
          } else if (key === "refresh_extension_catalog") {
            dispatch(bumpCatalogRevision({}));
          } else if (key === "refresh_board" && fontMessage.boardId) {
            dispatch(onFetchBoard({ id: fontMessage.boardId }));
          }
        });
      } else if (fontMessage.type === "pluginLog") {
        const entry = fontMessage.entry;
        if (entry && entry.pluginId) {
          dispatch(
            onAppendOutputEntry({
              channelId: `plugin:${entry.pluginId}`,
              pluginId: entry.pluginId,
              kind: "plugin",
              entry: {
                id: entry.id,
                timestamp: entry.timestamp,
                level: entry.level,
                source: entry.source,
                message: entry.message,
              },
            }),
          );
        }
      } else if (fontMessage.type === "flowEvent") {
        // Scheduled flow execution node events forwarded to WidgetFlow
        const eventData = (fontMessage as any).data;
        if (eventData) {
          dispatch(onScheduledFlowEvent(eventData));
        }
      }
    };

    const reconnect = () => {
      if (!enabled) return;
      setReconnect(Math.random());
    };

    ws.onerror = reconnect;
    ws.onclose = reconnect;

    return () => {
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
      try {
        ws.close();
      } catch (e) {}
    };
  }, [clientId, dispatch, enabled, reconnectTriger, setReconnect]);

  const sendMsg = useCallback((message: string) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(message);
  }, []);

  return { sendMsg, clientId };
};

export default useInit;
