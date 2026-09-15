/*
 * 查询返回条数限制
 */
import React, { useContext } from "react";
import classNames from "classnames";
import styles from "./TableLimit.less";
import { InputNumber } from "antd";
import { useI18n } from "hooks";
import { QueryContext } from "../../../query";

const TableLimit = () => {
  const { query, updateQuery } = useContext(QueryContext);
  const i18n = useI18n();

  const value = query.tableConfig?.limit;

  const handleChange = (v: number | null) => {
    updateQuery({
      ...query,
      tableConfig: {
        ...(query.tableConfig || {}),
        limit: v == null ? undefined : Number(v),
      },
    });
  };

  if (!query.dataConfig?.dsTableId) return null;

  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.title)}>
        {i18n.text("block.query.table.limit")}
      </div>
      <InputNumber
        style={{ width: 120, marginTop: 4 }}
        value={value}
        onChange={handleChange}
        min={1}
        placeholder={i18n.text("block.query.table.limit.placeholder")}
      />
    </div>
  );
};

export default TableLimit;
