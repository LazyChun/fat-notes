import React from "react";
import classNames from "classnames";
import styles from "./MetricSelector.less";
import { MetricSelect, Filters } from "./components";

// 指标选择器
const MetricSelector = () => {
  return (
    <div className={classNames(styles.container)}>
      <MetricSelect />
      <Filters />
    </div>
  );
};

export default MetricSelector;
