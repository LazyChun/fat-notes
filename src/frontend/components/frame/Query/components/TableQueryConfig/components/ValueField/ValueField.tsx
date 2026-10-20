/*
 * 值项（Y 轴）字段选择
 * 当 valueAgg 为 none 时只能选择数值列
 * 当 valueAgg 为 count 时可以为空（COUNT(*)）
 * 其他聚合方式也需选择数值列
 */
import React, { useContext, useMemo } from "react";
import classNames from "classnames";
import styles from "./ValueField.less";
import { Select } from "antd";
import { useI18n, useDbs } from "hooks";
import { Tip, HighLightText } from "components";
import { useSafeState } from "ahooks";
import { QueryContext } from "../../../query";
import { matchPinyin } from "@/utils/pinyinMatch";

const ValueField = () => {
  const { query, updateQuery } = useContext(QueryContext);
  const i18n = useI18n();
  const { dsItems, dbItems } = useDbs();
  const dsItem = dsItems?.find((item) => item.id === query?.dbSource);
  const dsTable = dsItem?.tables?.find(
    (t) => t.id === query.dataConfig?.dsTableId,
  );
  const dsColumns = dsTable?.columns || [];
  const dbItem = dbItems?.find((item) => item.id === dsItem?.dbId);
  const dbTable = dbItem?.tables?.find((t) => t.id === dsTable?.dbTableId);
  const dbColumns = dbTable?.columns || [];
  const [searchValue, setSearchValue] = useSafeState("");

  const valueAgg = query.tableConfig?.valueAgg || "none";
  const canBeAny = valueAgg !== "none" && valueAgg !== "count";

  const options = useMemo(() => {
    return dsColumns.filter((c) => {
      if (!matchPinyin(c.name, searchValue)) return false;
      // 对应数据库列的类型
      const dbCol = dbColumns.find((dc) => dc.id === c.dbColumnId);
      if (valueAgg === "none") {
        // 无聚合 - 只能选数值列
        return dbCol?.dataType === "number";
      }
      if (valueAgg === "count") {
        // count - 任意列均可
        return true;
      }
      // sum/avg/min/max 需要数值
      if (canBeAny) {
        return dbCol?.dataType === "number";
      }
      return true;
    });
  }, [$.toKey(dsColumns, dbColumns, searchValue, valueAgg)]);

  const handleSelect = (colId: string) => {
    updateQuery({
      ...query,
      tableConfig: {
        ...(query.tableConfig || {}),
        valueColId: colId,
      },
    });
  };

  if (!query.dataConfig?.dsTableId) return null;

  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.title)}>
        {i18n.text("block.query.table.valueField")}
      </div>
      <Select
        style={{ width: 200, marginTop: 4 }}
        placeholder={
          valueAgg === "count"
            ? i18n.text("block.query.table.valueField.count.placeholder")
            : i18n.text("block.query.table.valueField.placeholder")
        }
        value={query.tableConfig?.valueColId || undefined}
        onSelect={(v) => handleSelect(v)}
        showSearch
        searchValue={searchValue}
        filterOption={false}
        onSearch={(v) => setSearchValue(v)}
        allowClear
        onClear={() => handleSelect("")}
      >
        {options.map((c) => {
          return (
            <Select.Option key={c.id} value={c.id}>
              <Tip text={c.name}>
                <HighLightText searchText={searchValue}>{c.name}</HighLightText>
              </Tip>
            </Select.Option>
          );
        })}
      </Select>
    </div>
  );
};

export default ValueField;
