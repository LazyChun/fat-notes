import React, { useCallback, useEffect, useState } from "react";
import styles from "./FatHubWorkFlow.less";
import classnames from "classnames";
import { Spin } from "antd";
import { FatHubWorkFlowCard, FatHubWorkFlowHeader } from "./components";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import { getInstallInfo } from "reducers/extension/extensionInstallSlice";

const PAGE_SIZE = 30;

interface FatHubWorkFlowItem {
  workFlowId: string;
  workFlowName: string;
  workFlowSlug: string;
  workFlowDescription: string;
  workFlowIcon: string;
  downloadUrl?: string;
  versionDownloadUrl?: string;
  workFlowCategory: string;
  workFlowStatus: string;
  workFlowVersion: string;
  versionId?: string;
  version: string;
  versionStatus: string;
  releaseNotes: string;
  workFlowCreatedAt: number;
  workFlowUpdatedAt: number;
  versionPublishedAt: number;
  tags?: Array<{ id?: string; name?: string }>;
  securityLevel?: string;
}

interface QueryWorkFlowsResp {
  items?: FatHubWorkFlowItem[];
  total?: number;
  page?: number;
  pageSize?: number;
  hasMore?: boolean;
  categories?: string[];
  statuses?: string[];
}

const FatHubWorkFlow: React.FC = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [items, setItems] = useState<FatHubWorkFlowItem[]>([]);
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

  const loadWorkFlows = useCallback(
    async (nextPage: number, reset: boolean) => {
      if (reset) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      try {
        const resp = await $.get<QueryWorkFlowsResp>("app/search/queryWorkFlows", {
          keyword: debouncedSearchText,
          category: selectedCategory,
          status: selectedStatus,
          page: String(nextPage),
          pageSize: String(PAGE_SIZE),
        });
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
    void loadWorkFlows(1, true);
  }, [loadWorkFlows]);

  useEffect(() => {
    void dispatch(
      getInstallInfo({
        extensionTypes: ["workFlow"],
      }),
    );
  }, [dispatch]);

  const handleLoadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    void loadWorkFlows(page + 1, false);
  }, [hasMore, loadWorkFlows, loading, loadingMore, page]);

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
      <FatHubWorkFlowHeader
        searchText={searchText}
        onSearchTextChange={setSearchText}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        selectedStatus={selectedStatus}
        onStatusChange={setSelectedStatus}
        categories={categories}
        statuses={statuses}
        onRefreshCatalog={() => loadWorkFlows(1, true)}
      />
      <div className={styles.content} onScroll={handleScroll}>
        <Spin spinning={loading} classNames={{ root: styles.spinWrapper }}>
          {items.length === 0 && !loading ? (
            <div className={styles.empty}>{i18n.text("common.data.empty")}</div>
          ) : (
            <div className={styles.cardGrid}>
              {items.map((item) => (
                <div key={item.workFlowId} className={styles.cardItem}>
                  <FatHubWorkFlowCard item={item} />
                </div>
              ))}
            </div>
          )}
        </Spin>
      </div>
      {loadingMore && (
        <div className={styles.loadingMore}>
          {i18n.text("extensions.fatHub.workflows.loadingMore")}
        </div>
      )}
    </div>
  );
};

export default FatHubWorkFlow;
