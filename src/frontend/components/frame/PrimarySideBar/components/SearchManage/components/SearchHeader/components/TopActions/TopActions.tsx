import React, { useMemo } from "react";
import styles from "./TopActions.less";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  clearResults,
  fetchContentSearch,
  setExpandedKeys,
  setFilesExclude,
  setFilesInclude,
  setKeyword,
  setShowFileFilters,
} from "reducers/search/contentSearchSlice";
import { Space } from "antd";

const TopActions = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { results, expandedKeys, keyword, filesInclude, filesExclude } =
    useAppSelector((state) => state.contentSearch);

  const handleRefresh = () => {
    dispatch(fetchContentSearch());
  };

  const handleClear = () => {
    dispatch(clearResults());
    dispatch(setKeyword(""));
    dispatch(setShowFileFilters(false));
    dispatch(setFilesInclude(""));
    dispatch(setFilesExclude(""));
  };

  const allKeys = useMemo(() => {
    return results.map((result) => result.boardId);
  }, [results]);

  const isAllCollapsed = expandedKeys.length === 0;
  const hasResults = results.length > 0;
  const hasKeyword = !!keyword;
  const hasFileFilter = !!filesInclude || !!filesExclude;
  const isClearDisabled = !hasKeyword && !hasFileFilter && !hasResults;
  const isRefreshDisabled = !hasKeyword;
  const isToggleDisabled = !hasResults;
  const disabledIconColor = "#bfbfbf";

  const handleToggleExpand = () => {
    if (isAllCollapsed) {
      dispatch(setExpandedKeys(allKeys));
    } else {
      dispatch(setExpandedKeys([]));
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.title}>{i18n.text("search.action.title")}</div>
      <Space size={4}>
        <Tip title={i18n.text("search.action.refresh")} type="tooltip">
          <Icon
            type={IconType.REFRESH}
            size={14}
            button
            disabled={isRefreshDisabled}
            color={isRefreshDisabled ? disabledIconColor : undefined}
            onClick={handleRefresh}
          />
        </Tip>
        <Tip title={i18n.text("search.action.clear")} type="tooltip">
          <Icon
            type={IconType.CLEAR_ALL}
            size={14}
            button
            disabled={isClearDisabled}
            color={isClearDisabled ? disabledIconColor : undefined}
            onClick={handleClear}
          />
        </Tip>
        <Tip
          title={
            isAllCollapsed
              ? i18n.text("search.action.expandAll")
              : i18n.text("search.action.collapseAll")
          }
          type="tooltip"
        >
          <div className={styles.iconBtn}>
            <Icon
              type={
                isAllCollapsed ? IconType.EXPAND_ALL : IconType.COLLAPSE_ALL
              }
              size={14}
              button
              disabled={isToggleDisabled}
              color={isToggleDisabled ? disabledIconColor : undefined}
              onClick={handleToggleExpand}
            />
          </div>
        </Tip>
      </Space>
    </div>
  );
};

export default TopActions;
