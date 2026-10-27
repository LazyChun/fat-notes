import React, { useCallback, useEffect, useState } from "react";
import styles from "./FatHubFunc.less";
import classnames from "classnames";
import { Spin } from "antd";
import { FatHubFuncCard, FatHubFuncHeader } from "./components";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import { getInstallInfo } from "reducers/extension/extensionInstallSlice";

const PAGE_SIZE = 30;

interface FatHubFuncItem {
  funcId: string;
  funcName: string;
  funcSlug: string;
  funcDescription: string;
  funcIcon: string;
  downloadUrl?: string;
  versionDownloadUrl?: string;
  funcCategory: string;
  funcStatus: string;
  funcVersion: string;
  versionId?: string;
  version: string;
  versionStatus: string;
  releaseNotes: string;
  funcCreatedAt: number;
  funcUpdatedAt: number;
  versionPublishedAt: number;
  tags?: Array<{ id?: string; name?: string }>;
  securityLevel?: string;
}

interface QueryFuncsResp {
  items?: FatHubFuncItem[];
  total?: number;
  page?: number;
  pageSize?: number;
  hasMore?: boolean;
  categories?: string[];
  statuses?: string[];
}

const FatHubFunc: React.FC = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [items, setItems] = useState<FatHubFuncItem[]>([]);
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

  const loadFuncs = useCallback(
    async (nextPage: number, reset: boolean) => {
      if (reset) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      try {
        const resp = await $.get<QueryFuncsResp>("app/search/queryFuncs", {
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
    void loadFuncs(1, true);
  }, [loadFuncs]);

  useEffect(() => {
    void dispatch(
      getInstallInfo({
        extensionTypes: ["func"],
      }),
    );
  }, [dispatch]);

  const handleLoadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    void loadFuncs(page + 1, false);
  }, [hasMore, loadFuncs, loading, loadingMore, page]);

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
      <FatHubFuncHeader
        searchText={searchText}
        onSearchTextChange={setSearchText}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        selectedStatus={selectedStatus}
        onStatusChange={setSelectedStatus}
        categories={categories}
        statuses={statuses}
        onRefreshCatalog={() => loadFuncs(1, true)}
      />
      <div className={styles.content} onScroll={handleScroll}>
        <Spin spinning={loading} classNames={{ root: styles.spinWrapper }}>
          {items.length === 0 && !loading ? (
            <div className={styles.empty}>{i18n.text("common.data.empty")}</div>
          ) : (
            <div className={styles.cardGrid}>
              {items.map((item) => (
                <div key={item.funcId} className={styles.cardItem}>
                  <FatHubFuncCard item={item} />
                </div>
              ))}
            </div>
          )}
        </Spin>
      </div>
      {loadingMore && (
        <div className={styles.loadingMore}>
          {i18n.text("extensions.fatHub.funcs.loadingMore")}
        </div>
      )}
    </div>
  );
};

export default FatHubFunc;
