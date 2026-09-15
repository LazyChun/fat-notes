/*
 * 值项聚合方式 none-无 count sum avg min max
 */
import React, { useContext, useMemo } from "react";
import classNames from "classnames";
import styles from "./ValueAgg.less";
import { Select } from "antd";
import { useI18n } from "hooks";
import { QueryContext } from "../../../query";

const ValueAgg = () => {
  const { query, updateQuery } = useContext(QueryContext);
  const i18n = useI18n();

  const value = query.tableConfig?.valueAgg || "none";

  const options = useMemo(() => {
    return [
      { label: i18n.text("block.query.table.valueAgg.none"), value: "none" },
      { label: i18n.text("block.query.table.valueAgg.count"), value: "count" },
      { label: i18n.text("block.query.table.valueAgg.sum"), value: "sum" },
      { label: i18n.text("block.query.table.valueAgg.avg"), value: "avg" },
      { label: i18n.text("block.query.table.valueAgg.min"), value: "min" },
      { label: i18n.text("block.query.table.valueAgg.max"), value: "max" },
    ];
  }, [i18n.locale]);

  const handleChange = (v: string) => {
    updateQuery({
      ...query,
      tableConfig: {
        ...(query.tableConfig || {}),
        valueAgg: v,
      },
    });
  };

  if (!query.dataConfig?.dsTableId) return null;

  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.title)}>
        {i18n.text("block.query.table.valueAgg")}
      </div>
      <Select
        style={{ width: 120, marginTop: 4 }}
        value={value}
        onChange={handleChange}
        options={options}
      />
    </div>
  );
};

export default ValueAgg;
