import React from "react";
import classnames from "classnames";
import { CaseSensitive, WholeWord, Regex } from "lucide-react";
import { Tip } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  setKeyword,
  setMatchCase,
  setMatchWholeWord,
  setUseRegex,
  fetchContentSearch,
  clearResults,
} from "reducers/search/contentSearchSlice";
import styles from "./SearchInput.less";

const SearchInput = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { keyword, matchCase, matchWholeWord, useRegex } = useAppSelector(
    (state) => state.contentSearch,
  );

  const handleSearch = () => {
    dispatch(fetchContentSearch());
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  return (
    <div className={styles.box}>
      <input
        className={styles.input}
        placeholder={i18n.text("search.input.placeholder")}
        value={keyword}
        spellCheck={false}
        onChange={(e) => {
          const value = e.target.value;
          dispatch(setKeyword(value));
          if (!value) {
            dispatch(clearResults());
          }
        }}
        onKeyDown={handleKeyDown}
      />
      <div className={styles.controls}>
        <Tip title={i18n.text("search.matchCase")} type="tooltip">
          <button
            type="button"
            className={classnames(styles.toggle, {
              [styles.checked]: matchCase,
            })}
            aria-pressed={matchCase}
            aria-label={i18n.text("search.matchCase")}
            onClick={() => dispatch(setMatchCase(!matchCase))}
          >
            <CaseSensitive size={14} />
          </button>
        </Tip>
        <Tip title={i18n.text("search.matchWholeWord")} type="tooltip">
          <button
            type="button"
            className={classnames(styles.toggle, {
              [styles.checked]: matchWholeWord,
            })}
            aria-pressed={matchWholeWord}
            aria-label={i18n.text("search.matchWholeWord")}
            onClick={() => dispatch(setMatchWholeWord(!matchWholeWord))}
          >
            <WholeWord size={14} />
          </button>
        </Tip>
        <Tip title={i18n.text("search.useRegex")} type="tooltip">
          <button
            type="button"
            className={classnames(styles.toggle, {
              [styles.checked]: useRegex,
            })}
            aria-pressed={useRegex}
            aria-label={i18n.text("search.useRegex")}
            onClick={() => dispatch(setUseRegex(!useRegex))}
          >
            <Regex size={14} />
          </button>
        </Tip>
      </div>
    </div>
  );
};

export default SearchInput;
