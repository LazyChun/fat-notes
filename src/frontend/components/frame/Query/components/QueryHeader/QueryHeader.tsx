import React from "react";
import styles from "./QueryHeader.less";
import {
  Open,
  DsSelector,
  QueryName,
  Show,
  QueryCopy,
  QueryDelete,
  DragSort,
  HiddenText,
  QueryModeSwitch,
  QueryAiGenerate,
} from "./components";
import classNames from "classnames";

// 查询头
const QueryHeader = () => {
  return (
    <div className={styles.container}>
      <div className={classNames(styles.start)}>
        <Open />
        <QueryName />
        <DsSelector />
        <QueryModeSwitch />
        <HiddenText />
      </div>
      <div className={classNames(styles.end)}>
        <QueryAiGenerate />
        <QueryCopy />
        <Show />
        <QueryDelete />
        <DragSort />
      </div>
    </div>
  );
};

export default QueryHeader;
