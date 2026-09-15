/*
 * 数据表查询配置面板
 */
import React from "react";
import classNames from "classnames";
import styles from "./TableQueryConfig.less";
import {
  TableSelect,
  NameField,
  ValueField,
  ValueAgg,
  GroupFields,
  TableFilters,
  TableLimit,
} from "./components";

const TableQueryConfig = () => {
  return (
    <div className={classNames(styles.container)}>
      <TableSelect />
      <NameField />
      <ValueField />
      <ValueAgg />
      <GroupFields />
      <TableLimit />
      <TableFilters />
    </div>
  );
};

export default TableQueryConfig;
