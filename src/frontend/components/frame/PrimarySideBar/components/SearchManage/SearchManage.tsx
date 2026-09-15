import React from "react";
import classnames from "classnames";
import styles from "./SearchManage.less";
import SearchHeader from "./components/SearchHeader/SearchHeader";
import SearchResults from "./components/SearchResults/SearchResults";

interface SearchManageProps {}

// 搜索管理
const SearchManage = (props: SearchManageProps) => {
  return (
    <div
      className={classnames(
        styles.container,
        "flex flex-col h-full w-full bg-background",
      )}
    >
      <SearchHeader />
      <SearchResults />
    </div>
  );
};

export default SearchManage;
