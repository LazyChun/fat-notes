import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "reducers/store";
import { fetchContentSearch } from "reducers/search/contentSearchSlice";
import styles from "./SearchHeader.less";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  SearchInput,
  ReplaceInput,
  TopActions,
  FilesInclude,
  FilesExclude,
} from "./components";

const SearchHeader = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { keyword, filesInclude, filesExclude, showReplaceInput } = useSelector(
    (state: RootState) => state.contentSearch,
  );
  const [isRangeExpanded, setIsRangeExpanded] = useState(false);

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

  return (
    <div className="flex flex-col gap-2 p-2">
      <TopActions />
      <SearchInput />
      {showReplaceInput && <ReplaceInput />}

      <div
        className="flex items-center justify-center gap-2 cursor-pointer  opacity-60 hover:opacity-100 transition-opacity"
        onClick={() => setIsRangeExpanded(!isRangeExpanded)}
      >
        <div className="flex-1 h-px bg-border" />
        {isRangeExpanded ? (
          <ChevronUp size={14} className="text-muted-foreground" />
        ) : (
          <ChevronDown size={14} className="text-muted-foreground" />
        )}
        <div className="flex-1 h-px bg-border" />
      </div>

      {isRangeExpanded && (
        <div className={styles.filesRangeBox}>
          <FilesInclude />
          <FilesExclude />
        </div>
      )}
    </div>
  );
};

export default SearchHeader;
