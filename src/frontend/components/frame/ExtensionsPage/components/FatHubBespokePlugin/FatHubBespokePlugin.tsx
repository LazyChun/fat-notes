import React, { useCallback, useEffect, useState } from "react";
import styles from "./FatHubBespokePlugin.less";
import classnames from "classnames";
import { Spin } from "antd";
import {
  FatHubBespokePluginCard,
  FatHubBespokePluginHeader,
} from "./components";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import { getInstallInfo } from "reducers/extension/extensionInstallSlice";

const PAGE_SIZE = 30;

interface FatHubBespokePluginItem {
  bespokePluginId: string;
  bespokePluginName: string;
  bespokePluginSlug: string;
  bespokePluginDescription: string;
  bespokePluginIcon: string;
  downloadUrl?: string;
  versionDownloadUrl?: string;
  bespokePluginCategory: string;
  bespokePluginStatus: string;
  bespokePluginVersion: string;
  versionId?: string;
  version: string;
  versionStatus: string;
  releaseNotes: string;
  bespokePluginCreatedAt: number;
  bespokePluginUpdatedAt: number;
  versionPublishedAt: number;
  tags?: Array<{ id?: string; name?: string }>;
  securityLevel?: string;
  githubUrl?: string;
  giteeUrl?: string;
}

interface QueryBespokePluginsResp {
  items?: FatHubBespokePluginItem[];
  total?: number;
  page?: number;
  pageSize?: number;
  hasMore?: boolean;
  categories?: string[];
  statuses?: string[];
}

const FatHubBespokePlugin: React.FC = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [items, setItems] = useState<FatHubBespokePluginItem[]>([]);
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

  const loadBespokePlugins = useCallback(
    async (nextPage: number, reset: boolean) => {
      if (reset) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      try {
        const resp = await $.get<QueryBespokePluginsResp>(
          "app/search/queryBespokePlugins",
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
    void loadBespokePlugins(1, true);
  }, [loadBespokePlugins]);

  useEffect(() => {
    void dispatch(
      getInstallInfo({
        extensionTypes: ["bespokePlugin"],
      }),
    );
  }, [dispatch]);

  const handleLoadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    void loadBespokePlugins(page + 1, false);
  }, [hasMore, loadBespokePlugins, loading, loadingMore, page]);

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
      <FatHubBespokePluginHeader
        searchText={searchText}
        onSearchTextChange={setSearchText}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        selectedStatus={selectedStatus}
        onStatusChange={setSelectedStatus}
        categories={categories}
        statuses={statuses}
        onRefreshCatalog={() => loadBespokePlugins(1, true)}
      />
      <div className={styles.content} onScroll={handleScroll}>
        <Spin spinning={loading} classNames={{ root: styles.spinWrapper }}>
          {items.length === 0 && !loading ? (
            <div className={styles.empty}>{i18n.text("common.data.empty")}</div>
          ) : (
            <div className={styles.cardGrid}>
              {items.map((item) => (
                <div key={item.bespokePluginId} className={styles.cardItem}>
                  <FatHubBespokePluginCard item={item} />
                </div>
              ))}
            </div>
          )}
        </Spin>
      </div>
      {loadingMore && (
        <div className={styles.loadingMore}>
          {i18n.text("extensions.fatHub.bespokePlugins.loadingMore")}
        </div>
      )}
    </div>
  );
};

export default FatHubBespokePlugin;
