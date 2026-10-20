/*
 * 数据表选择 表格查询模式下可选任意表
 */
import React, { useContext, useMemo } from "react";
import classNames from "classnames";
import styles from "./TableSelect.less";
import { Select } from "antd";
import { useI18n, useDbs } from "hooks";
import { Tip, HighLightText } from "components";
import { useSafeState } from "ahooks";
import { basic } from "utils";
import { matchPinyin } from "@/utils/pinyinMatch";
import { QueryContext } from "../../../query";

const TableSelect = () => {
  const { query, updateQuery } = useContext(QueryContext);
  const i18n = useI18n();
  const { dsItems } = useDbs();
  const dsItem = dsItems?.find((item) => item.id === query?.dbSource);
  const [searchValue, setSearchValue] = useSafeState("");

  const tables = useMemo(() => {
    return (
      dsItem?.tables?.filter((t) => matchPinyin(t.name, searchValue)) || []
    );
  }, [$.toKey(dsItem?.tables, searchValue)]);

  // 选择数据表
  const handleSelectTable = (dsTableId: string) => {
    updateQuery({
      ...query,
      dataConfig: {
        ...query.dataConfig,
        dsTableId,
        funcs: [],
        filters: [{ id: basic.uuid(), operator: "equal" }],
      },
      // 切换表，重置 tableConfig
      tableConfig: {
        ...(query.tableConfig || {}),
        nameColId: undefined,
        valueColId: undefined,
        groups: [],
        filters: [{ id: basic.uuid(), operator: "equal" }],
      },
    });
  };

  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.title)}>
        {i18n.text("block.query.table.dsTable")}
      </div>
      <Select
        style={{ width: 200, marginTop: 4 }}
        placeholder={i18n.text("block.query.table.dsTable.placeholder")}
        value={query.dataConfig?.dsTableId || undefined}
        onSelect={(v) => handleSelectTable(v)}
        showSearch
        searchValue={searchValue}
        filterOption={false}
        onSearch={(v) => setSearchValue(v)}
      >
        {tables.map((t) => {
          return (
            <Select.Option key={t.id} value={t.id}>
              <Tip text={t.name}>
                <HighLightText searchText={searchValue}>{t.name}</HighLightText>
              </Tip>
            </Select.Option>
          );
        })}
      </Select>
    </div>
  );
};

export default TableSelect;
