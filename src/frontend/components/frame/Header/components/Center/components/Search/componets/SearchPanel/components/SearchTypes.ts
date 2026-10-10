export type GlobalSearchItemType =
  | "file"
  | "extension"
  | "feature"
  | "workflow"
  | "skill"
  | "mcp_tool"
  | "mcp_server"
  | "bespoke_plugin"
  | "collection";

export type GlobalSearchActionKind =
  | "open_file"
  | "open_extension"
  | "run_workflow"
  | "open_chat"
  | "open_tool"
  | "open_server";

export interface GlobalSearchAction {
  kind: GlobalSearchActionKind;
  payload: Record<string, string>;
}

export interface GlobalSearchMatch {
  field: "name" | "desc" | "feature_match" | "keyword";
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
