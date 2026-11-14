import React from "react";
import styles from "./SearchPanel.less";
import { Input, Spin, type InputRef } from "antd";
import {
  MacCommandOutlined,
  MessageOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { useI18n } from "hooks";
import { RecentUsePanel, SearchResultsPanel, WorksPanel } from "./components";
import {
  GlobalSearchItem,
  PluginGlobalSearchItem,
} from "./components/SearchTypes";
import {
  getSearchProviders,
  resolvePluginSearchItem,
  subscribe,
} from "@/pluginSdk/registry";
import type { PluginSearchItemDef } from "@/pluginSdk/types";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onNavigate } from "reducers/router/routerSlice";
import { onActiveMenu, onLayoutShow } from "reducers/frame/frameSlice";
import { setActiveCatalogKey } from "reducers/extension/extensionSlice";
import { matchPinyinHit } from "@/utils/pinyinMatch";
import { requestBlockInputFill } from "@/utils/blockInputFill";
import { matchLoadedFunctionInputs } from "@/utils/functionSearchMatch";

interface SearchPanelProps {
  visible: boolean;
  onClose: () => void;
  /** 打开命令面板（关闭搜索面板由外层处理） */
  onOpenCommandPalette: () => void;
}

interface QueryRespData {
  items?: GlobalSearchItem[];
  costMs?: number;
}

interface RecentRespData {
  items?: GlobalSearchItem[];
}

type SearchStatus = "empty" | "searching" | "result";

const SEARCH_TYPES: GlobalSearchItem["type"][] = [
  "file",
  "extension",
  "feature",
  "workflow",
  "skill",
  "mcp_tool",
  "mcp_server",
  "bespoke_plugin",
  "collection",
  "plugin",
];

/** 单个 provider 最多贡献的结果数，防止宽匹配淹没文件结果 */
const PLUGIN_ITEMS_PER_PROVIDER_LIMIT = 8;
/** 插件项总上限 */
const PLUGIN_ITEMS_TOTAL_LIMIT = 12;

/** 插件搜索项本地匹配评分（对齐后端 _match_text：名称前缀 1.0 / 名称包含 0.9 / 描述·关键词 0.72 / 多词 0.82·0.62；输入模式命中 0.85；支持拼音/首字母） */
const matchPluginSearchItem = (
  item: PluginSearchItemDef,
  query: string,
): { field: "name" | "desc" | "keyword" | "input"; score: number } | null => {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const title = (item.title || "").trim();
  const desc = (item.desc || "").trim();
  const titleHit = matchPinyinHit(title, q);
  if (titleHit === "prefix") return { field: "name", score: 1.0 };
  if (titleHit === "contains") return { field: "name", score: 0.9 };
  // 输入内容匹配（如计算器算式 1+1）：优先级低于名称、高于描述/关键词
  if (item.inputPattern) {
    try {
      // 插件侧正则可能带 g flag，test 有 lastIndex 状态，先复位
      item.inputPattern.lastIndex = 0;
      if (item.inputPattern.test(q)) {
        return { field: "input", score: 0.85 };
      }
    } catch {
      /* 非法正则忽略，继续走文本匹配 */
    }
  }
  if (matchPinyinHit(desc, q)) return { field: "desc", score: 0.72 };
  const keywordHit = (item.keywords || []).some(
    (kw) => matchPinyinHit((kw || "").trim(), q) !== null,
  );
  if (keywordHit) return { field: "keyword", score: 0.72 };
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    if (tokens.every((token) => matchPinyinHit(title, token) !== null)) {
      return { field: "name", score: 0.82 };
    }
    if (tokens.every((token) => matchPinyinHit(desc, token) !== null)) {
      return { field: "desc", score: 0.62 };
    }
  }
  return null;
};

/** 聚合插件注册的搜索项并匹配当前 query */
const matchPluginItems = (query: string): PluginGlobalSearchItem[] => {
  const results: PluginGlobalSearchItem[] = [];
  for (const { pluginId, def: provider } of getSearchProviders()) {
    let providerCount = 0;
    for (const item of provider.items) {
      if (providerCount >= PLUGIN_ITEMS_PER_PROVIDER_LIMIT) break;
      const matched = matchPluginSearchItem(item, query);
      if (!matched) continue;
      providerCount += 1;
      results.push({
        id: `${pluginId}:${provider.id}:${item.id}`,
        type: "plugin",
        name: item.title,
        desc: item.desc || "",
        action: {
          kind: "open_plugin_item",
          payload: {
            pluginId,
            providerId: provider.id,
            itemId: item.id,
            activityId: item.activityId || "",
            // 仅 inputPattern 命中时落库 query（自动填入用）；名称/描述/关键词命中只打开不填入
            ...(matched.field === "input" ? { query: query.trim() } : {}),
          },
        },
        match: { field: matched.field, ranges: [], score: matched.score },
        meta: { tag: item.tag || provider.name || "" },
        pluginIcon: item.icon,
      });
      if (results.length >= PLUGIN_ITEMS_TOTAL_LIMIT) return results;
    }
  }
  return results;
};

const SearchPanel: React.FC<SearchPanelProps> = (props) => {
  const { visible, onClose, onOpenCommandPalette } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const boards = useAppSelector((state) => state.board.boards);
  const inputRef = React.useRef<InputRef>(null);
  const requestIdRef = React.useRef(0);
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState<SearchStatus>("empty");
  const [results, setResults] = React.useState<GlobalSearchItem[]>([]);
  const [recentItems, setRecentItems] = React.useState<GlobalSearchItem[]>([]);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [searching, setSearching] = React.useState(false);
  // 插件注册表版本号：插件异步加载/卸载时递增，触发查询 effect 重新聚合插件搜索项
  const [registryVersion, setRegistryVersion] = React.useState(0);

  React.useEffect(() => {
    const d = subscribe(() => setRegistryVersion((v) => v + 1));
    return () => d.dispose();
  }, []);

  const quickActions = React.useMemo(
    () => [
      {
        key: "open_chat",
        icon: <MessageOutlined />,
        title: i18n.text("common.globalSearch.quick.openChat"),
        desc: i18n.text("common.globalSearch.quick.openChat.desc"),
        onClick: () => {
          // 显示 AI 聊天侧栏，快速进入 AI 对话
          dispatch(onLayoutShow({ key: "secondarySidebar", value: true }));
          onClose();
        },
      },
      {
        key: "open_command",
        icon: <MacCommandOutlined />,
        title: i18n.text("common.globalSearch.quick.openCommand"),
        desc: i18n.text("common.globalSearch.quick.openCommand.desc"),
        onClick: () => {
          onOpenCommandPalette();
        },
      },
    ],
    [dispatch, i18n, onClose, onOpenCommandPalette],
  );

  const loadRecent = React.useCallback(async () => {
    const resp = await $.get<RecentRespData>("app/search/recent", {
      limit: "20",
    });
    if (!resp.isOk) return;
    const items = Array.isArray(resp.data?.items) ? resp.data.items : [];
    setRecentItems(items);
  }, []);

  const executeItem = React.useCallback(
    async (item: GlobalSearchItem) => {
      const action = item.action || { kind: "open_extension", payload: {} };
      try {
        await $.post<{ saved?: boolean }>("app/search/record", {
          search_text: query.trim(),
          selected_type: item.type,
          selected_id: item.id,
          selected_name: item.name,
          selected_payload: action.payload || {},
        });
      } catch (e) {
        console.error(e);
      }

      const actionPayload = action.payload || {};
      if (action.kind === "open_file") {
        // 优先从 meta.fileId 读取，其次从路径中提取 fatFiles/{fileId}.json
        const metaFileId = String(
          (item.meta?.fileId as string | number | boolean | undefined) || "",
        );
        const filePath = String(actionPayload.filePath || "");
        const pathMatch = filePath
          .replace(/\\/g, "/")
          .match(/\/fatFiles\/([^/]+)\.json$/i);
        const fileId =
          metaFileId ||
          String(actionPayload.fileId || "") ||
          String(actionPayload.boardId || "") ||
          (pathMatch ? pathMatch[1] : "");
        const fillBlockId = String(actionPayload.blockId || "");
        const fillValue =
          String(actionPayload.fillValue || "") || query.trim();
        if (fillBlockId && fillValue) {
          requestBlockInputFill(fillBlockId, fillValue);
        }
        if (fileId) {
          const params: Record<string, unknown> = { nonce: Date.now() };
          const lineNo = item.meta?.lineNo;
          if (typeof lineNo === "number") {
            params.lineNo = lineNo;
          }
          dispatch(
            onNavigate({
              targetType: "board",
              targetId: fileId,
              params: params as Record<string, any>,
            }),
          );
        } else if (filePath) {
          await $.copy(filePath, "common.globalSearch.action.fileCopied");
        }
      } else if (action.kind === "open_plugin_item") {
        // 插件注册的搜索项：从注册表解析（recent 重放同样走这里），插件卸载时提示
        const resolved = resolvePluginSearchItem(
          String(actionPayload.pluginId || ""),
          String(actionPayload.providerId || ""),
          String(actionPayload.itemId || ""),
        );
        if (!resolved) {
          $.warn(i18n.text("common.globalSearch.action.pluginMissing"));
          onClose();
          return;
        }
        const activityId =
          String(actionPayload.activityId || "") ||
          resolved.item.activityId ||
          "";
        if (activityId) {
          dispatch(onActiveMenu(`bespoke:${activityId}`));
        }
        // 仅 inputPattern 命中时 payload 带 query；名称/描述命中不传，避免把「计算器」等塞进输入框
        const triggerQuery =
          String(actionPayload.query || "").trim() || undefined;
        resolved.item.onSelect?.(triggerQuery);
      } else {
        if (item.type === "collection") {
          dispatch(setActiveCatalogKey("fathub.collections"));
        }
        window.dispatchEvent(
          new CustomEvent("fatnotes-global-search-select", {
            detail: { item },
          }),
        );
        $.success(i18n.text("common.globalSearch.action.selected"));
      }
      onClose();
    },
    [dispatch, i18n, onClose, query],
  );

  React.useEffect(() => {
    if (!visible) return;
    setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
    if (!query.trim()) {
      setStatus("empty");
      setResults([]);
      setActiveIndex(0);
      void loadRecent();
    }
  }, [loadRecent, query, visible]);

  React.useEffect(() => {
    if (!visible) return;
    const key = query.trim();
    if (!key) {
      setSearching(false);
      setStatus("empty");
      setResults([]);
      setActiveIndex(0);
      return;
    }
    setStatus("searching");
    const timer = window.setTimeout(async () => {
      setSearching(true);
      const currentRequestId = requestIdRef.current + 1;
      requestIdRef.current = currentRequestId;
      const resp = await $.post<QueryRespData>("app/search/query", {
        query: key,
        limit: 50,
        types: SEARCH_TYPES,
        withRecentBoost: true,
      });
      if (currentRequestId !== requestIdRef.current) return;
      setSearching(false);
      const backendItems: GlobalSearchItem[] = resp.isOk
        ? Array.isArray(resp.data?.items)
          ? resp.data.items
          : []
        : [];
      // 已打开的页面以内存中的规则为准，避免未保存的配置被磁盘旧结果盖住
      const loadedBoardIds = new Set(
        boards
          .filter((board) => (board.blocks || []).length > 0)
          .map((board) => board.id),
      );
      const backendKept = backendItems.filter((item) => {
        const boardId = String(item.action?.payload?.boardId || "");
        const blockId = String(item.action?.payload?.blockId || "");
        if (blockId && boardId && loadedBoardIds.has(boardId)) return false;
        return true;
      });
      const functionItems: GlobalSearchItem[] = matchLoadedFunctionInputs(
        boards,
        key,
      ).map((hit) => ({
        id: hit.id,
        type: "feature",
        name: hit.name,
        desc: hit.desc,
        icon: "",
        action: { kind: "open_file", payload: hit.payload },
        match: {
          field: "input",
          ranges: [] as Array<[number, number]>,
          score: hit.score,
        },
        meta: { fileId: hit.payload.fileId, inputMatch: true },
      }));
      // 后端结果与插件注册项合并：按 match.score 稳定降序（同分后端项在前）
      const pluginItems = matchPluginItems(key);
      const merged = [...backendKept, ...functionItems, ...pluginItems].sort(
        (a, b) => (b.match?.score ?? 0) - (a.match?.score ?? 0),
      );
      setStatus("result");
      setResults(merged.slice(0, 50));
      setActiveIndex(0);
    }, 150);

    return () => {
      window.clearTimeout(timer);
    };
  }, [boards, query, registryVersion, visible]);

  const handleKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (status !== "result") return;
      if (results.length === 0) return;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((prev) => (prev + 1) % results.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
        return;
      }
      if (event.key === "Tab") {
        event.preventDefault();
        const first = results[0];
        if (first?.name) {
          setQuery(first.name);
        }
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        const current = results[activeIndex] || results[0];
        if (current) {
          void executeItem(current);
        }
      }
    },
    [activeIndex, executeItem, onClose, results, status],
  );

  if (!visible) {
    return null;
  }

  return (
    <div className={styles.container}>
      <div className={styles.panel}>
        <div className={styles.inputRow}>
          <Input
            ref={inputRef}
            value={query}
            variant="borderless"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            className={styles.input}
            placeholder={i18n.text("common.globalSearch.input.placeholder")}
          />
        </div>
        {status === "empty" ? (
          <div className={styles.emptyBody}>
            <WorksPanel actions={quickActions} />
            <RecentUsePanel
              query={query}
              items={recentItems}
              onSelect={executeItem}
            />
          </div>
        ) : (
          <div className={styles.resultBody}>
            <SearchResultsPanel
              query={query}
              searching={searching}
              items={results}
              activeIndex={activeIndex}
              onActiveIndexChange={setActiveIndex}
              onSelect={executeItem}
            />
          </div>
        )}
        <div className={styles.footer}>
          <span>{i18n.text("common.globalSearch.footer.navigate")}</span>
          <span>{i18n.text("common.globalSearch.footer.open")}</span>
          <span>{i18n.text("common.globalSearch.footer.close")}</span>
          {status === "searching" ? (
            <span className={styles.loading}>
              <Spin size="small" />
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default SearchPanel;
