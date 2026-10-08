import React, { useEffect } from "react";
import classnames from "classnames";
import { ChevronRight } from "lucide-react";
import { Tip } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchContentSearch,
  setShowReplaceInput,
} from "reducers/search/contentSearchSlice";
import styles from "./SearchHeader.less";
import {
  SearchInput,
  ReplaceInput,
  TopActions,
  FilesInclude,
  FilesExclude,
} from "./components";

const SearchHeader = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { keyword, filesInclude, filesExclude, showReplaceInput } =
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

  const toggleExpanded = () => {
    dispatch(setShowReplaceInput(!showReplaceInput));
  };

  return (
    <div className={styles.container}>
      <TopActions />
      <div className={styles.fields}>
        <Tip
          title={
            showReplaceInput
              ? i18n.text("search.action.hideReplace")
              : i18n.text("search.action.showReplace")
          }
          type="tooltip"
        >
          <button
            type="button"
            className={classnames(styles.expandBtn, {
              [styles.expandBtnOpen]: showReplaceInput,
            })}
            aria-expanded={showReplaceInput}
            aria-label={
              showReplaceInput
                ? i18n.text("search.action.hideReplace")
                : i18n.text("search.action.showReplace")
            }
            onClick={toggleExpanded}
          >
            <ChevronRight size={16} strokeWidth={2} />
          </button>
        </Tip>
        <div className={styles.inputs}>
          <SearchInput />
          {showReplaceInput && <ReplaceInput />}
          {showReplaceInput && (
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
