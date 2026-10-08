import React, { useEffect } from "react";
import classnames from "classnames";
import { ChevronRight } from "lucide-react";
import { Tip } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchContentSearch,
  setShowFileFilters,
} from "reducers/search/contentSearchSlice";
import styles from "./SearchHeader.less";
import {
  SearchInput,
  TopActions,
  FilesInclude,
  FilesExclude,
} from "./components";

const SearchHeader = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { keyword, filesInclude, filesExclude, showFileFilters } =
    useAppSelector((state) => state.contentSearch);

  useEffect(() => {
    if (!keyword) {
      return;
    }

    const timer = window.setTimeout(() => {
      dispatch(fetchContentSearch());
    }, 300);

    return () => {
      window.clearTimeout(timer);
    };
  }, [dispatch, keyword, filesInclude, filesExclude]);

  const toggleFileFilters = () => {
    dispatch(setShowFileFilters(!showFileFilters));
  };

  return (
    <div className={styles.container}>
      <TopActions />
      <div className={styles.fields}>
        <Tip
          title={
            showFileFilters
              ? i18n.text("search.action.hideFiles")
              : i18n.text("search.action.showFiles")
          }
          type="tooltip"
        >
          <button
            type="button"
            className={classnames(styles.expandBtn, {
              [styles.expandBtnOpen]: showFileFilters,
            })}
            aria-expanded={showFileFilters}
            aria-label={
              showFileFilters
                ? i18n.text("search.action.hideFiles")
                : i18n.text("search.action.showFiles")
            }
            onClick={toggleFileFilters}
          >
            <ChevronRight size={16} strokeWidth={2} />
          </button>
        </Tip>
        <div className={styles.inputs}>
          <SearchInput />
          {showFileFilters && (
            <div className={styles.filesRangeBox}>
              <FilesInclude />
              <FilesExclude />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SearchHeader;
