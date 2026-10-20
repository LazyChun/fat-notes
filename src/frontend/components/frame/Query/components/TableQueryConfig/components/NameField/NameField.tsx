/*
 * 名称项（X 轴）字段选择
 */
import React, { useContext, useMemo } from "react";
import classNames from "classnames";
import styles from "./NameField.less";
import { Select } from "antd";
import { useI18n, useDbs } from "hooks";
import { Tip, HighLightText } from "components";
import { useSafeState } from "ahooks";
import { QueryContext } from "../../../query";
import { matchPinyin } from "@/utils/pinyinMatch";

const NameField = () => {
  const { query, updateQuery } = useContext(QueryContext);
  const i18n = useI18n();
  const { dsItems } = useDbs();
  const dsItem = dsItems?.find((item) => item.id === query?.dbSource);
  const dsTable = dsItem?.tables?.find(
    (t) => t.id === query.dataConfig?.dsTableId,
  );
  const dsColumns = dsTable?.columns || [];
  const [searchValue, setSearchValue] = useSafeState("");

  const options = useMemo(() => {
    return dsColumns.filter((c) => matchPinyin(c.name, searchValue));
  }, [$.toKey(dsColumns, searchValue)]);

  const handleSelect = (colId: string) => {
    updateQuery({
      ...query,
      tableConfig: {
        ...(query.tableConfig || {}),
        nameColId: colId,
      },
    });
  };

  if (!query.dataConfig?.dsTableId) return null;

  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.title)}>
        {i18n.text("block.query.table.nameField")}
      </div>
      <Select
        style={{ width: 200, marginTop: 4 }}
        placeholder={i18n.text("block.query.table.nameField.placeholder")}
        value={query.tableConfig?.nameColId || undefined}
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

export default NameField;
