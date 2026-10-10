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
import { GlobalSearchItem } from "./components/SearchTypes";
import { useAppDispatch } from "reducers/store";
import { onNavigate } from "reducers/router/routerSlice";
import { setActiveCatalogKey } from "reducers/extension/extensionSlice";

interface SearchPanelProps {
  visible: boolean;
  onClose: () => void;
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
];

const SearchPanel: React.FC<SearchPanelProps> = (props) => {
  const { visible, onClose } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const inputRef = React.useRef<InputRef>(null);
  const requestIdRef = React.useRef(0);
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState<SearchStatus>("empty");
  const [results, setResults] = React.useState<GlobalSearchItem[]>([]);
  const [recentItems, setRecentItems] = React.useState<GlobalSearchItem[]>([]);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [searching, setSearching] = React.useState(false);

  const quickActions = React.useMemo(
    () => [
      {
        key: "open_chat",
        icon: <MessageOutlined />,
        title: i18n.text("common.globalSearch.quick.openChat"),
        desc: i18n.text("common.globalSearch.quick.openChat.desc"),
        onClick: () => {
          $.warn(i18n.text("common.globalSearch.quick.todo"));
          onClose();
        },
      },
      {
        key: "open_command",
        icon: <MacCommandOutlined />,
        title: i18n.text("common.globalSearch.quick.openCommand"),
        desc: i18n.text("common.globalSearch.quick.openCommand.desc"),
        onClick: () => {
          $.warn(i18n.text("common.globalSearch.quick.todo"));
          onClose();
        },
      },
    ],
    [i18n, onClose],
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
        const fileId = metaFileId || (pathMatch ? pathMatch[1] : "");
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
      if (!resp.isOk) {
        setStatus("result");
        setResults([]);
        setActiveIndex(0);
        return;
      }
      const items = Array.isArray(resp.data?.items) ? resp.data.items : [];
      setStatus("result");
      setResults(items);
      setActiveIndex(0);
    }, 150);

    return () => {
      window.clearTimeout(timer);
    };
  }, [query, visible]);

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
