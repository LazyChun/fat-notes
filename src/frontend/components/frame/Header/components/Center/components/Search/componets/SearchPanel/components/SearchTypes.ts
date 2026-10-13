import type { ComponentType, CSSProperties } from "react";

export type GlobalSearchItemType =
  | "file"
  | "extension"
  | "feature"
  | "workflow"
  | "skill"
  | "mcp_tool"
  | "mcp_server"
  | "bespoke_plugin"
  | "collection"
  | "plugin";

export type GlobalSearchActionKind =
  | "open_file"
  | "open_extension"
  | "run_workflow"
  | "open_chat"
  | "open_tool"
  | "open_server"
  | "open_plugin_item";

export interface GlobalSearchAction {
  kind: GlobalSearchActionKind;
  payload: Record<string, string>;
}

export interface GlobalSearchMatch {
  field: "name" | "desc" | "feature_match" | "keyword" | "input";
  ranges: Array<[number, number]>;
  score: number;
}

export interface GlobalSearchItem {
  id: string;
  type: GlobalSearchItemType;
  name: string;
  desc?: string;
  icon?: string;
  action: GlobalSearchAction;
  match: GlobalSearchMatch;
  meta?: Record<string, string | number | boolean>;
}

/**
 * 插件注册的搜索项在面板内的运行时形态：
 * GlobalSearchItem.icon 是 string URL（AppSearchItem 走 CacheImg），
 * 插件项的 React 图标组件走 pluginIcon 扩展字段，结构类型兼容
 * GlobalSearchItem[] 的既有传递。
 */
export interface PluginGlobalSearchItem extends GlobalSearchItem {
  pluginIcon?: ComponentType<{ style?: CSSProperties }>;
}
