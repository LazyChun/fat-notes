import React, { useCallback, useEffect, useState } from "react";
import styles from "./FatHubMcpServer.less";
import classnames from "classnames";
import { Spin } from "antd";
import { FatHubMcpServerCard, FatHubMcpServerHeader } from "./components";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import { getInstallInfo } from "reducers/extension/extensionInstallSlice";

const PAGE_SIZE = 30;

interface FatHubMcpServerItem {
  mcpServerId: string;
  mcpServerName: string;
  mcpServerSlug: string;
  mcpServerDescription: string;
  mcpServerIcon: string;
  downloadUrl?: string;
  versionDownloadUrl?: string;
  mcpServerCategory: string;
  mcpServerStatus: string;
  mcpServerVersion: string;
  versionId?: string;
  version: string;
  versionStatus: string;
  releaseNotes: string;
  mcpServerCreatedAt: number;
  mcpServerUpdatedAt: number;
  versionPublishedAt: number;
  tags?: Array<{ id?: string; name?: string }>;
  securityLevel?: string;
}

interface QueryMcpServersResp {
  items?: FatHubMcpServerItem[];
  total?: number;
  page?: number;
  pageSize?: number;
  hasMore?: boolean;
  categories?: string[];
  statuses?: string[];
}

const FatHubMcpServer: React.FC = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [items, setItems] = useState<FatHubMcpServerItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<string[]>([]);

  const [searchText, setSearchText] = useState("");
  const [debouncedSearchText, setDebouncedSearchText] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchText(searchText.trim());
    }, 300);
    return () => {
      window.clearTimeout(timer);
    };
  }, [searchText]);

  const loadMcpServers = useCallback(
    async (nextPage: number, reset: boolean) => {
      if (reset) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      try {
        const resp = await $.get<QueryMcpServersResp>(
          "app/search/queryMcpServers",
          {
            keyword: debouncedSearchText,
            category: selectedCategory,
            status: selectedStatus,
            page: String(nextPage),
            pageSize: String(PAGE_SIZE),
          },
        );
        if (!resp.isOk) return;

        const data = resp.data || {};
        const pageItems = Array.isArray(data.items) ? data.items : [];
        const nextHasMore = !!data.hasMore;
        const nextCategories = Array.isArray(data.categories)
          ? data.categories.filter((it) => !!String(it || "").trim())
          : [];
        const nextStatuses = Array.isArray(data.statuses)
          ? data.statuses.filter((it) => !!String(it || "").trim())
          : [];

        setPage(nextPage);
        setHasMore(nextHasMore);
        setCategories(nextCategories);
        setStatuses(nextStatuses);
        setItems((prev) => (reset ? pageItems : prev.concat(pageItems)));
      } finally {
        if (reset) {
          setLoading(false);
        } else {
          setLoadingMore(false);
        }
      }
    },
    [debouncedSearchText, selectedCategory, selectedStatus],
  );

  useEffect(() => {
    void loadMcpServers(1, true);
  }, [loadMcpServers]);

  useEffect(() => {
    void dispatch(
      getInstallInfo({
        extensionTypes: ["mcpServer"],
      }),
    );
  }, [dispatch]);

  const handleLoadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    void loadMcpServers(page + 1, false);
  }, [hasMore, loadMcpServers, loading, loadingMore, page]);

  const handleScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const { scrollTop, clientHeight, scrollHeight } = e.currentTarget;
      if (
        scrollTop + clientHeight >= scrollHeight - 100 &&
        !loading &&
        !loadingMore &&
        hasMore
      ) {
        handleLoadMore();
      }
    },
    [handleLoadMore, hasMore, loading, loadingMore],
  );

  return (
    <div className={classnames(styles.container)}>
      <FatHubMcpServerHeader
        searchText={searchText}
        onSearchTextChange={setSearchText}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        selectedStatus={selectedStatus}
        onStatusChange={setSelectedStatus}
        categories={categories}
        statuses={statuses}
        onRefreshCatalog={() => loadMcpServers(1, true)}
      />
      <div className={styles.content} onScroll={handleScroll}>
        <Spin spinning={loading} classNames={{ root: styles.spinWrapper }}>
          {items.length === 0 && !loading ? (
            <div className={styles.empty}>{i18n.text("common.data.empty")}</div>
          ) : (
            <div className={styles.cardGrid}>
              {items.map((item) => (
                <div key={item.mcpServerId} className={styles.cardItem}>
                  <FatHubMcpServerCard item={item} />
                </div>
              ))}
            </div>
          )}
        </Spin>
      </div>
      {loadingMore && (
        <div className={styles.loadingMore}>
          {i18n.text("extensions.fatHub.mcpServers.loadingMore")}
        </div>
      )}
    </div>
  );
};

export default FatHubMcpServer;
