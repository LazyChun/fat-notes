import React from "react";
import classNames from "classnames";
import styles from "./FilterSearchText.less";
import { SizeType } from "antd/es/config-provider/SizeContext";

interface FilterSearchTextProps {
  // 输入框大小
  size: SizeType;
}

const FilterSearchText = (props: FilterSearchTextProps) => {
  return <div className={classNames(styles.container)}></div>;
};

export default FilterSearchText;
