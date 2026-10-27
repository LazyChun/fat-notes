import React, { useCallback, useEffect, useState } from "react";
import styles from "./FatHubSkill.less";
import classnames from "classnames";
import { Spin } from "antd";
import { FatHubSkillCard, FatHubSkillHeader } from "./components";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import { getInstallInfo } from "reducers/extension/extensionInstallSlice";

const PAGE_SIZE = 30;

interface FatHubSkillItem {
  skillId: string;
  skillName: string;
  skillSlug: string;
  skillDescription: string;
  skillIcon: string;
  skillCategory: string;
  skillStatus: string;
  skillVersion: string;
  version: string;
  versionStatus: string;
  releaseNotes: string;
  skillCreatedAt: number;
  skillUpdatedAt: number;
  versionPublishedAt: number;
  tags?: Array<{ id?: string; name?: string }>;
  securityLevel?: string;
}

interface QuerySkillsResp {
  items?: FatHubSkillItem[];
  total?: number;
  page?: number;
  pageSize?: number;
  hasMore?: boolean;
  categories?: string[];
  statuses?: string[];
}

const FatHubSkill: React.FC = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [items, setItems] = useState<FatHubSkillItem[]>([]);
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

  const loadSkills = useCallback(
    async (nextPage: number, reset: boolean) => {
      if (reset) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      try {
        const resp = await $.get<QuerySkillsResp>("app/search/querySkills", {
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
    void loadSkills(1, true);
  }, [loadSkills]);

  useEffect(() => {
    void dispatch(
      getInstallInfo({
        extensionTypes: ["skill"],
      }),
    );
  }, [dispatch]);

  const handleLoadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    void loadSkills(page + 1, false);
  }, [hasMore, loadSkills, loading, loadingMore, page]);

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
      <FatHubSkillHeader
        searchText={searchText}
        onSearchTextChange={setSearchText}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        selectedStatus={selectedStatus}
        onStatusChange={setSelectedStatus}
        categories={categories}
        statuses={statuses}
        onRefreshCatalog={() => loadSkills(1, true)}
      />
      <div className={styles.content} onScroll={handleScroll}>
        <Spin spinning={loading} classNames={{ root: styles.spinWrapper }}>
          {items.length === 0 && !loading ? (
            <div className={styles.empty}>{i18n.text("common.data.empty")}</div>
          ) : (
            <div className={styles.cardGrid}>
              {items.map((item) => (
                <div key={item.skillId} className={styles.cardItem}>
                  <FatHubSkillCard item={item} />
                </div>
              ))}
            </div>
          )}
        </Spin>
      </div>
      {loadingMore && (
        <div className={styles.loadingMore}>
          {i18n.text("extensions.fatHub.skills.loadingMore")}
        </div>
      )}
    </div>
  );
};

export default FatHubSkill;
