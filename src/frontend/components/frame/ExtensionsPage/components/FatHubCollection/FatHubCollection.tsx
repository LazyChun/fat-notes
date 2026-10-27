import React, { useCallback, useEffect, useState } from "react";
import styles from "./FatHubCollection.less";
import classnames from "classnames";
import { Spin } from "antd";
import { FatHubCollectionCard, FatHubCollectionHeader } from "./components";
import type { FatHubCollectionItem } from "./components/FatHubCollectionCard/FatHubCollectionCard";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import { getInstallInfo } from "reducers/extension/extensionInstallSlice";
import { COLLECTION_INSTALL_TYPES } from "../collectionInstall";

const PAGE_SIZE = 30;

interface QueryCollectionsResp {
  items?: FatHubCollectionItem[];
  total?: number;
  page?: number;
  pageSize?: number;
  hasMore?: boolean;
  categories?: string[];
  statuses?: string[];
}

const FatHubCollection: React.FC = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [items, setItems] = useState<FatHubCollectionItem[]>([]);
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

  const loadCollections = useCallback(
    async (nextPage: number, reset: boolean) => {
      if (reset) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }
      try {
        const resp = await $.get<QueryCollectionsResp>(
          "app/search/queryCollections",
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
        setPage(nextPage);
        setHasMore(!!data.hasMore);
        setCategories(
          Array.isArray(data.categories)
            ? data.categories.filter((it) => !!String(it || "").trim())
            : [],
        );
        setStatuses(
          Array.isArray(data.statuses)
            ? data.statuses.filter((it) => !!String(it || "").trim())
            : [],
        );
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
    void loadCollections(1, true);
  }, [loadCollections]);

  useEffect(() => {
    void dispatch(
      getInstallInfo({
        extensionTypes: [...COLLECTION_INSTALL_TYPES],
      }),
    );
  }, [dispatch]);

  const handleLoadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    void loadCollections(page + 1, false);
  }, [hasMore, loadCollections, loading, loadingMore, page]);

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
      <FatHubCollectionHeader
        searchText={searchText}
        onSearchTextChange={setSearchText}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        selectedStatus={selectedStatus}
        onStatusChange={setSelectedStatus}
        categories={categories}
        statuses={statuses}
        onRefreshCatalog={() => loadCollections(1, true)}
      />
      <div className={styles.content} onScroll={handleScroll}>
        <Spin spinning={loading} classNames={{ root: styles.spinWrapper }}>
          {items.length === 0 && !loading ? (
            <div className={styles.empty}>{i18n.text("common.data.empty")}</div>
          ) : (
            <div className={styles.cardGrid}>
              {items.map((item) => (
                <div key={item.collectionId} className={styles.cardItem}>
                  <FatHubCollectionCard item={item} />
                </div>
              ))}
            </div>
          )}
        </Spin>
      </div>
      {loadingMore && (
        <div className={styles.loadingMore}>
          {i18n.text("extensions.fatHub.collections.loadingMore")}
        </div>
      )}
    </div>
  );
};

export default FatHubCollection;
