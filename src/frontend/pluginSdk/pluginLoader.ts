/*
 * Plugin loader — uses @module-federation/runtime to pull remote bundles
 * published under `/extensions/bespokePlugins/{local|remote}/<id>/dist/`.
 *
 * Shared singletons ensure plugins reuse the host's React, ReactDOM, antd,
 * react-redux and react-intl — so hooks and contexts work across the
 * federation boundary.
 */
import * as React from "react";
import * as ReactDOM from "react-dom";
import * as ReactJSXRuntime from "react/jsx-runtime";
import * as ReactReduxNS from "react-redux";
import * as ReactIntlNS from "react-intl";
import * as AntdNS from "antd";
import {
  init as mfInit,
  loadRemote,
  registerRemotes,
} from "@module-federation/runtime";
import type { FatNotesPluginSDK, PluginModule } from "./types";
import { createSdk } from "./sdkFactory";
import {
  disposePlugin,
  markPluginsSynced,
  rememberPluginName,
  setPluginReloading,
} from "./registry";
import requests from "@/utils/requests";

/* --------------------- Module-Federation cache busting ---------------------
 * In dev mode we want a plugin's new dist/backend edits to take effect without
 * a full page reload.
 *
 * Approach: on every (re)load we assign the plugin a BRAND-NEW MF `name`
 * (`<baseMfName>__r<counter>`) while pinning `entryGlobalName` to the
 * bundle's real window-global (`<baseMfName>`). From MF's perspective, each
 * reload is a fresh, never-seen-before remote:
 *   - `options.remotes`, `moduleCache`, `globalLoading`, `manifestCache`,
 *     and `__FEDERATION__.__INSTANCES__` all key off the unique name, so
 *     there is no duplicate-detection path and no stale entry to reuse.
 *   - the webpack bundle still exposes `window[baseMfName]`, so MF reads
 *     the new container from the correct global.
 *
 * Before registering the new unique name we explicitly call
 * `remoteHandler.removeRemote({name: prevUniqueName})` (and defensively
 * `delete window[baseMfName]`) so `loadEntryScript`'s early-return
 * (`if (window[globalName]) return it;`) cannot serve the previous container.
 *
 * We still sweep `<script>`/`<link>` DOM nodes because those are owned by
 * webpack, not MF, and accumulate across reloads.
 */

/**
 * Remove stale `<script>` / `<link>` DOM nodes that reference a previous
 * entryUrl of this plugin. Safe to call at any time — does NOT touch MF
 * runtime state.
 */
function purgeInjectedScripts(
  mfName: string,
  entryUrl?: string,
  pluginId?: string,
): void {
  try {
    const assets = Array.from(
      document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>(
        "script[src], link[href]",
      ),
    );
    let removed = 0;
    for (const s of assets) {
      const src = s.getAttribute("src") || s.getAttribute("href") || "";
      if (!src) continue;
      const matchesMfName =
        src.includes(`/${mfName}/`) || src.includes(`-${mfName}.`);
      const matchesPluginId = pluginId
        ? src.includes(`/bespokePluginsDev/${pluginId}/`) ||
          src.includes(`/bespokePlugins/local/${pluginId}/`) ||
          src.includes(`/bespokePlugins/remote/${pluginId}/`)
        : false;
      const matchesEntry = entryUrl
        ? src.split("?")[0] === entryUrl.split("?")[0]
        : false;
      if (matchesMfName || matchesPluginId || matchesEntry) {
        try {
          s.parentNode?.removeChild(s);
          removed += 1;
        } catch {
          /* ignore */
        }
      }
    }
    // eslint-disable-next-line no-console
    console.log(
      `[fatNotes] injected scripts swept for ${mfName}: removed=${removed}`,
    );
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn(`[fatNotes] purgeInjectedScripts error for ${mfName}:`, e);
  }
}

/** Style tags added by each plugin load so unload/reload can remove them. */
const pluginStyleNodes = new Map<string, Set<HTMLStyleElement>>();

function listStyleElements(): HTMLStyleElement[] {
  return Array.from(document.querySelectorAll<HTMLStyleElement>("style"));
}

/**
 * antd is a shared singleton, and its css-in-js runtime injects `<style>` tags
 * into `document.head` (`data-css-hash` / `data-rc-order`). Those tags are also
 * created while a plugin loads, because `activate()` and the host re-render in
 * the same window. The css-in-js cache treats an inserted tag as permanent
 * until every consumer unmounts, so deleting the node on plugin unload leaves
 * host widgets (the extensions sidebar tree, for example) without layout CSS.
 */
function isSharedRuntimeStyle(style: HTMLStyleElement): boolean {
  return (
    style.hasAttribute("data-css-hash") ||
    style.hasAttribute("data-token-hash") ||
    style.hasAttribute("data-cache-path") ||
    style.hasAttribute("data-rc-order") ||
    style.hasAttribute("rc-util-key")
  );
}

function captureNewStyleNodes(
  pluginId: string,
  before: Set<HTMLStyleElement>,
): void {
  const existing =
    pluginStyleNodes.get(pluginId) || new Set<HTMLStyleElement>();
  for (const style of listStyleElements()) {
    if (before.has(style) || isSharedRuntimeStyle(style)) continue;
    existing.add(style);
  }
  pluginStyleNodes.set(pluginId, existing);
}

function purgeInjectedStyles(pluginId: string, mfName: string): void {
  const owned = pluginStyleNodes.get(pluginId);
  let removed = 0;
  if (owned) {
    for (const style of owned) {
      if (isSharedRuntimeStyle(style)) continue;
      try {
        style.parentNode?.removeChild(style);
        removed += 1;
      } catch {
        /* ignore */
      }
    }
    pluginStyleNodes.delete(pluginId);
  }
  // eslint-disable-next-line no-console
  console.log(
    `[fatNotes] injected styles swept for ${mfName}: removed=${removed}`,
  );
}

/** Append a per-reload cache buster so MF's unique-key differs every time. */
function withHmrBust(url: string): string {
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}_hmr=${Date.now()}`;
}

/**
 * Track the module object (and its `activate` fn) returned by the last load
 * of each pluginId. On the next reload we compare by reference to tell
 * whether MF actually gave us a freshly-evaluated module or served a cached
 * one — invaluable for diagnosing "reloaded but still renders old content"
 * issues (visible in DevTools as `moduleIdentity: CACHED`).
 */
const lastLoadedMod = new Map<
  string,
  { mod: PluginModule; activate: PluginModule["activate"] }
>();

/** Describes one active bespoke plugin as returned by the host backend. */
export interface ActiveBespokePlugin {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  version?: string;
  active: boolean;
  /** "local" — built from workspace source, "remote" — installed package. */
  source: "local" | "remote";
  /** Absolute URL to the MF remoteEntry.js */
  entryUrl: string;
  /** Name used for ModuleFederationPlugin `name` (must match the bundle) */
  mfName: string;
  /** Exposed key to load, defaults to "./plugin" */
  exposeKey: string;
  /** Embedded manifest (title/contributions hints etc.) */
  manifest?: Record<string, unknown>;
  /** True when plugin is loaded from the developer's dist folder (dev mode). */
  dev?: boolean;
  /** Persisted dev-mode flag from manifest */
  devMode?: boolean;
  /** Absolute path to the dev dist folder (host-side) */
  devPath?: string;
  /** True when plugin has an enabled backend process. */
  hasBackend?: boolean;
}

interface LoadedEntry {
  sdk: FatNotesPluginSDK;
  mod: PluginModule;
  mfName: string;
  pluginId: string;
  /** Identity of the package currently running. A change means reload. */
  signature: string;
}

/**
 * FatHub 更新只换磁盘上的包，插件 id 不变。同步时用这份签名判断要不要
 * 卸掉再加载，否则已在内存里的旧模块会一直留着，直到用户禁用再启用。
 */
function pluginSignature(plugin: ActiveBespokePlugin): string {
  return [
    plugin.version || "",
    plugin.entryUrl || "",
    plugin.mfName || "",
    plugin.exposeKey || "",
    plugin.hasBackend ? "1" : "0",
  ].join("\0");
}

const loaded = new Map<string, LoadedEntry>();
const loadingPromises = new Map<string, Promise<void>>();
let initialized = false;
let federationHost: unknown = null;

/** Per-plugin monotonic reload counter used to mint unique MF names. */
let uniqueNameCounter = 0;
/** The unique MF name we registered for each plugin on its latest load. */
const lastUniqueMfName = new Map<string, string>();

/*
 * --- Webpack JSONP chunk-loading globals ---
 *
 * Every webpack bundle that splits code into chunks installs a global JSONP
 * queue named `self["webpackChunk<sanitized-package-name>"]`. Each remote
 * bundle (plugin) has its OWN such global, e.g. `webpackChunktest_plugin3`.
 *
 * On reload the NEW remoteEntry.js executes:
 *   var q = self[key] = self[key] || [];
 *   q.forEach(webpackJsonpCallback.bind(null, 0));   // <- stale entries!
 *   q.push = webpackJsonpCallback.bind(null, q.push.bind(q));
 *
 * If we do NOT clear `self[key]`, the new runtime iterates the OLD queued
 * push entries (which reference the OLD chunk id `__federation_expose_plugin`
 * + OLD module factories) and BOTH (a) marks the chunk as already loaded, so
 * the fresh `__federation_expose_plugin.<newHash>.js` is never fetched, and
 * (b) registers the OLD module factories into the new runtime's
 * `__webpack_modules__`. The new runtime then runs the OLD factory bodies,
 * producing fresh Function instances with OLD source — i.e. `moduleIdentity`
 * reads FRESH while the UI still shows stale content.
 *
 * We snapshot the host's own `webpackChunk*` keys once (at `ensureInit`),
 * and after each plugin load we diff to discover which new `webpackChunk*`
 * keys the plugin installed. Those are stored per-pluginId so the next
 * reload can `delete self[key]` right before loading the new remoteEntry.
 */
const HOST_WEBPACK_CHUNK_KEYS = new Set<string>();
const pluginWebpackChunkKeys = new Map<string, Set<string>>();

function listWebpackChunkKeys(): string[] {
  const g = self as unknown as Record<string, unknown>;
  const out: string[] = [];
  try {
    for (const k of Object.keys(g)) {
      if (k.startsWith("webpackChunk") && Array.isArray(g[k])) out.push(k);
    }
  } catch {
    /* ignore */
  }
  return out;
}

const HOST_CHUNK_SNAPSHOT_KEY = "__fatNotesHostWebpackChunkKeys";

/** Snapshot host's own webpackChunk* globals so we never touch them. */
function snapshotHostWebpackChunkKeys(): void {
  const g = self as unknown as Record<string, unknown>;
  const saved = g[HOST_CHUNK_SNAPSHOT_KEY];
  if (Array.isArray(saved)) {
    for (const key of saved) {
      if (typeof key === "string") HOST_WEBPACK_CHUNK_KEYS.add(key);
    }
    return;
  }
  const keys = listWebpackChunkKeys();
  for (const key of keys) HOST_WEBPACK_CHUNK_KEYS.add(key);
  g[HOST_CHUNK_SNAPSHOT_KEY] = keys;
}

/**
 * Record every new `webpackChunk*` global installed since the plugin was
 * loaded. Called AFTER a plugin's remoteEntry has executed.
 */
function captureNewChunkKeys(pluginId: string): void {
  const existing = pluginWebpackChunkKeys.get(pluginId) || new Set<string>();
  for (const k of listWebpackChunkKeys()) {
    if (!HOST_WEBPACK_CHUNK_KEYS.has(k)) existing.add(k);
  }
  pluginWebpackChunkKeys.set(pluginId, existing);
}

/**
 * Delete the plugin's webpackChunk* globals so the NEXT remoteEntry.js will
 * allocate a fresh empty queue and not inherit stale push entries.
 */
function clearPluginChunkKeys(pluginId: string): void {
  const g = self as unknown as Record<string, unknown>;
  const keys = pluginWebpackChunkKeys.get(pluginId);
  if (!keys) return;
  for (const k of keys) {
    try {
      if (k in g) delete g[k];
    } catch {
      /* ignore */
    }
  }
  pluginWebpackChunkKeys.delete(pluginId);
}

/**
 * Drop webpackChunk* globals that no loaded plugin owns.
 * A failed load installs the queue before we can record it. The next
 * remoteEntry then replays that queue and keeps the broken module factory.
 */
function clearUnownedChunkKeys(): void {
  const g = self as unknown as Record<string, unknown>;
  const owned = new Set<string>();
  for (const keys of pluginWebpackChunkKeys.values()) {
    for (const key of keys) owned.add(key);
  }
  for (const key of listWebpackChunkKeys()) {
    if (HOST_WEBPACK_CHUNK_KEYS.has(key) || owned.has(key)) continue;
    try {
      delete g[key];
    } catch {
      /* ignore */
    }
  }
}

let sweptOrphanChunks = false;

/** One sweep per page, before any plugin script runs, so in-flight queues stay put. */
function sweepOrphanChunkKeysOnce(): void {
  if (sweptOrphanChunks) return;
  sweptOrphanChunks = true;
  clearUnownedChunkKeys();
}

/**
 * Tear down the prior MF registration for a plugin by its unique name:
 *  - splice `options.remotes`
 *  - delete `host.moduleCache[uniqueName]`
 *  - delete `globalLoading[uniqueKey]`, `manifestCache[entry]`
 *  - splice `__FEDERATION__.__INSTANCES__`
 *  - delete `CurrentGlobal[entryGlobalName]` (i.e. `window[baseMfName]`)
 */
function removeRemoteByUniqueName(uniqueName: string): void {
  try {
    const host = federationHost as {
      remoteHandler?: { removeRemote?: (r: { name: string }) => void };
    } | null;
    host?.remoteHandler?.removeRemote?.({ name: uniqueName });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn(`[fatNotes] removeRemote(${uniqueName}) failed:`, e);
  }
}

/**
 * Defensively clear `window[baseMfName]` so MF's `loadEntryScript` early-return
 * cannot serve the previous container. Safe no-op if the global is absent.
 */
function clearWindowGlobal(baseMfName: string): void {
  try {
    const g = window as unknown as Record<string, unknown>;
    if (baseMfName in g) {
      delete g[baseMfName];
    }
  } catch {
    /* ignore */
  }
}

/** Shared singleton list — must match all keys plugin builds also declare. */
function getShared(): Record<string, unknown> {
  return {
    react: {
      version: "18.2.0",
      lib: () => React,
      shareConfig: { singleton: true, requiredVersion: "18.2.0" },
    },
    "react-dom": {
      version: "18.2.0",
      lib: () => ReactDOM,
      shareConfig: { singleton: true, requiredVersion: "18.2.0" },
    },
    "react/jsx-runtime": {
      version: "18.2.0",
      lib: () => ReactJSXRuntime,
      shareConfig: { singleton: true, requiredVersion: "18.2.0" },
    },
    "react-redux": {
      version: "9.1.2",
      lib: () => ReactReduxNS,
      shareConfig: { singleton: true, requiredVersion: "9.1.2" },
    },
    "react-intl": {
      version: "6.8.4",
      lib: () => ReactIntlNS,
      shareConfig: { singleton: true, requiredVersion: "6.8.4" },
    },
    antd: {
      version: "6.3.1",
      lib: () => AntdNS,
      shareConfig: { singleton: true, requiredVersion: "6.3.1" },
    },
  };
}

function ensureInit(): void {
  if (initialized) return;
  // Snapshot host's own webpackChunk* globals BEFORE any plugin is loaded so
  // subsequent per-plugin cleanups never touch them.
  snapshotHostWebpackChunkKeys();
  federationHost = mfInit({
    name: "fat_notes_host",
    remotes: [],
    shared: getShared() as never,
  });
  initialized = true;
}

async function resolveExposed(
  mfName: string,
  exposeKey: string,
): Promise<unknown> {
  const key = exposeKey.startsWith("./") ? exposeKey.slice(2) : exposeKey;
  return loadRemote(`${mfName}/${key}`);
}

function normalizeModule(m: unknown): PluginModule {
  if (!m || typeof m !== "object") {
    throw new Error("Plugin module is empty");
  }
  const any = m as Record<string, unknown>;
  const activate =
    (any.activate as PluginModule["activate"]) ||
    ((any.default as Record<string, unknown> | undefined)
      ?.activate as PluginModule["activate"]);
  if (typeof activate !== "function") {
    throw new Error("Plugin module is missing an activate(sdk) export");
  }
  const deactivate =
    (any.deactivate as PluginModule["deactivate"]) ||
    ((any.default as Record<string, unknown> | undefined)
      ?.deactivate as PluginModule["deactivate"]);
  return { activate, deactivate };
}

/** Start plugin backend process (fire-and-forget; logs errors). */
async function startBackend(pluginId: string): Promise<void> {
  try {
    await requests.post("app/pluginBackend/start", { pluginId });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(`[fatNotes] Failed to start backend for ${pluginId}:`, e);
  }
}

/** Stop plugin backend process (fire-and-forget). */
async function stopBackend(pluginId: string): Promise<void> {
  try {
    await requests.post("app/pluginBackend/stop", { pluginId });
  } catch {
    /* best-effort */
  }
}

/** Load a single plugin — idempotent; concurrent calls dedupe. */
export async function loadPlugin(plugin: ActiveBespokePlugin): Promise<void> {
  ensureInit();

  if (loaded.has(plugin.id)) return;
  const inflight = loadingPromises.get(plugin.id);
  if (inflight) return inflight;

  // Backend-only plugin (no frontend entry, e.g. fat-ai-base /
  // fat-browser-use): only ensure the backend process is
  // running; no Module Federation frontend to load.
  if (!plugin.entryUrl) {
    const p = (async () => {
      if (plugin.hasBackend) {
        await startBackend(plugin.id);
      }
      loaded.set(plugin.id, {
        sdk: null as unknown as FatNotesPluginSDK,
        mod: null as unknown as PluginModule,
        mfName: plugin.mfName,
        pluginId: plugin.id,
        signature: pluginSignature(plugin),
      });
      // eslint-disable-next-line no-console
      console.log(
        `[fatNotes] backend-only plugin loaded: ${plugin.id} (backend=${plugin.hasBackend})`,
      );
    })();
    loadingPromises.set(plugin.id, p);
    try {
      await p;
    } finally {
      loadingPromises.delete(plugin.id);
    }
    return;
  }

  const p = (async () => {
    // A failed load can leave webpackChunk* installed but untracked.
    // Sweep those once before the first plugin script of this page runs.
    sweepOrphanChunkKeysOnce();

    // Start backend process before activating frontend (if enabled)
    if (plugin.hasBackend) {
      await startBackend(plugin.id);
    }

    const styleNodesBeforeLoad = new Set(listStyleElements());

    // Remove any style tags left behind by a previous load attempt.
    purgeInjectedStyles(plugin.id, plugin.mfName);

    // Sweep stale <script>/<link> DOM nodes that referenced a previous
    // entryUrl for this plugin. Safe to do — does NOT touch MF runtime state.
    purgeInjectedScripts(plugin.mfName, plugin.entryUrl, plugin.id);

    // Tear down the previous MF registration (if any) BEFORE minting a new
    // unique name. This deletes `window[baseMfName]` so that MF's
    // `loadEntryScript` short-circuit (`if (window[globalName]) return it`)
    // cannot hand us back the stale container.
    const prevUniqueName = lastUniqueMfName.get(plugin.id);
    if (prevUniqueName) {
      removeRemoteByUniqueName(prevUniqueName);
    }
    // Belt-and-braces: also clear the window global directly in case MF's
    // removeRemote missed it (e.g., moduleCache entry was already gone).
    clearWindowGlobal(plugin.mfName);
    // Critical: delete the plugin's `webpackChunk*` JSONP global so the new
    // remoteEntry.js starts with an empty queue (see comment block above).
    // Without this the new runtime pre-registers OLD chunk factories and
    // never fetches the freshly-hashed expose chunk.
    clearPluginChunkKeys(plugin.id);

    // Append `_hmr=<ts>` so MF's per-remote uniqueKey (`name|entry`) is
    // different on every reload, forcing a fresh in-flight loader.
    const bustedEntry = withHmrBust(plugin.entryUrl);

    // Mint a brand-new MF name for this reload. Because the name is new,
    // MF cannot reuse any previous `options.remotes` / `moduleCache` /
    // `manifestCache` / `__INSTANCES__` entry — every load is a clean slate.
    // `entryGlobalName` is pinned to the bundle's actual window-global so
    // MF still reads the new container from the correct place.
    uniqueNameCounter += 1;
    const uniqueName = `${plugin.mfName}__r${uniqueNameCounter}`;
    lastUniqueMfName.set(plugin.id, uniqueName);

    registerRemotes(
      [
        {
          name: uniqueName,
          entryGlobalName: plugin.mfName,
          entry: bustedEntry,
        } as unknown as { name: string; entry: string },
      ],
      { force: true },
    );

    let raw: unknown;
    try {
      raw = await resolveExposed(
        uniqueName,
        plugin.exposeKey || "./plugin",
      );
    } finally {
      // Record the queue even when the expose module throws, so the next
      // reload can delete it instead of replaying the failed factory.
      captureNewChunkKeys(plugin.id);
    }
    const mod = normalizeModule(raw);
    const manifest = plugin.manifest || {};
    const manifestName =
      (typeof manifest.displayName === "string" && manifest.displayName) ||
      (typeof manifest.name === "string" && manifest.name) ||
      "";
    rememberPluginName(plugin.id, plugin.name || manifestName);
    const sdk = createSdk(plugin.id, plugin.name);
    await mod.activate(sdk);
    captureNewStyleNodes(plugin.id, styleNodesBeforeLoad);
    // Compare the newly-loaded module against the previous load for this
    // pluginId. If `mod === prev.mod` (or `mod.activate === prev.activate`)
    // after a hot-reload, MF handed us a CACHED module object — the script
    // was refetched but the container's exposed factory / webpack module
    // cache never got evicted. That's the classic "reloaded but renders old
    // content" smoking gun.
    const prev = lastLoadedMod.get(plugin.id);
    const moduleIdentity = prev
      ? prev.mod === mod
        ? "CACHED(same mod ref)"
        : prev.activate === mod.activate
          ? "CACHED(same activate ref)"
          : "FRESH"
      : "FIRST_LOAD";
    lastLoadedMod.set(plugin.id, { mod, activate: mod.activate });
    loaded.set(plugin.id, {
      sdk,
      mod,
      mfName: plugin.mfName,
      pluginId: plugin.id,
      signature: pluginSignature(plugin),
    });
    // Fingerprint the activate() function source so we can verify in DevTools
    // whether each hot-reload actually swapped in a freshly-evaluated module
    // (different fingerprint) or returned a cached one (identical fingerprint).
    let fp = "?";
    try {
      fp = String(mod.activate).length.toString();
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line no-console
    console.log(
      `[fatNotes] plugin loaded: ${plugin.id} (${uniqueName} → window[${plugin.mfName}]) <- ${bustedEntry} [activate.len=${fp}] [moduleIdentity=${moduleIdentity}]`,
    );
  })();

  loadingPromises.set(plugin.id, p);
  try {
    await p;
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(`[fatNotes] Failed to load plugin ${plugin.id}:`, e);
    throw e;
  } finally {
    loadingPromises.delete(plugin.id);
  }
}

/** Unload a plugin — calls deactivate(), removes all registered contributions. */
export async function unloadPlugin(pluginId: string): Promise<void> {
  const entry = loaded.get(pluginId);
  if (!entry) return;
  try {
    // Backend-only plugins have no frontend module (mod is null)
    if (entry.mod && typeof entry.mod.deactivate === "function") {
      await entry.mod.deactivate();
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(`[fatNotes] deactivate error for ${pluginId}:`, e);
  }
  // Stop backend process after frontend deactivation
  await stopBackend(pluginId);
  disposePlugin(pluginId);
  // Tear down MF state for this plugin's most recent unique registration so
  // memory doesn't grow on repeated reloads. The next loadPlugin() will mint
  // a NEW unique MF name, so even if we did nothing here the new load would
  // still be fresh; but cleaning up proactively also removes the stale
  // `window[baseMfName]` that would otherwise short-circuit MF's script load.
  const prevUniqueName = lastUniqueMfName.get(pluginId);
  if (prevUniqueName) {
    removeRemoteByUniqueName(prevUniqueName);
    lastUniqueMfName.delete(pluginId);
  }
  clearWindowGlobal(entry.mfName);
  purgeInjectedStyles(pluginId, entry.mfName);
  // Drop the plugin's webpackChunk* globals so a later re-activation starts
  // with a clean JSONP queue.
  clearPluginChunkKeys(pluginId);
  loaded.delete(pluginId);
  // Also remove from loadingPromises to ensure next loadPlugin()
  // actually triggers a fresh load instead of returning a stale Promise.
  loadingPromises.delete(pluginId);
}

/** True if this plugin id has been successfully loaded. */
export function isPluginLoaded(pluginId: string): boolean {
  return loaded.has(pluginId);
}

async function loadPluginRetrying(
  plugin: ActiveBespokePlugin,
  attempts: number,
): Promise<void> {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      await loadPlugin(plugin);
      return;
    } catch (e) {
      if (attempt >= attempts) throw e;
      // eslint-disable-next-line no-console
      console.warn(
        `[fatNotes] syncPlugins load attempt ${attempt} failed for ${plugin.id}, retrying in 1s...`,
        e,
      );
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
}

/** Apply a fresh list of active plugins: load missing ones, unload stale ones. */
export async function syncPlugins(
  plugins: ActiveBespokePlugin[],
): Promise<void> {
  try {
    const activeIds = new Set(plugins.filter((p) => p.active).map((p) => p.id));
    plugins.forEach((plugin) => {
      if (plugin.name) {
        rememberPluginName(plugin.id, plugin.name);
      }
    });

    // Unload plugins that are no longer active
    for (const id of Array.from(loaded.keys())) {
      if (!activeIds.has(id)) {
        await unloadPlugin(id);
      }
    }

    // Already-loaded plugins keep running until their package identity changes.
    // FatHub update keeps the same id and only replaces files on disk, so a
    // version / entry change must unload and load again. Otherwise the page
    // keeps the previous bundle until the user disables and re-enables it.
    const toLoad: Array<{ plugin: ActiveBespokePlugin; reload: boolean }> = [];
    for (const plugin of plugins) {
      if (!plugin.active) continue;
      const current = loaded.get(plugin.id);
      if (!current) {
        toLoad.push({ plugin, reload: false });
        continue;
      }
      const nextSignature = pluginSignature(plugin);
      if (current.signature === nextSignature) continue;
      // eslint-disable-next-line no-console
      console.log(
        `[fatNotes] plugin ${plugin.id} package changed, reloading`,
      );
      setPluginReloading(plugin.id, true);
      try {
        await unloadPlugin(plugin.id);
        toLoad.push({ plugin, reload: true });
      } catch (e) {
        setPluginReloading(plugin.id, false);
        // eslint-disable-next-line no-console
        console.error(`[fatNotes] syncPlugins unload failed for ${plugin.id}:`, e);
      }
    }

    await Promise.all(
      toLoad.map(async ({ plugin, reload }) => {
        try {
          await loadPluginRetrying(plugin, reload ? 3 : 1);
        } catch (e) {
          // eslint-disable-next-line no-console
          console.error(`[fatNotes] syncPlugins failed for ${plugin.id}:`, e);
        } finally {
          if (reload) setPluginReloading(plugin.id, false);
        }
      }),
    );
  } finally {
    markPluginsSynced();
  }
}
