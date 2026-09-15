/*
 * @Author: zhangchun
 * @Date: 2026-09-15 23:18:27
 * @Last Modified by:   zhangchun
 * @Last Modified time: 2026-09-15 23:18:27
 */
import React, { useMemo } from "react";
import { FatFilter } from "components";
import { useI18n } from "hooks";
import { ds } from "utils";
import { useDbs } from "hooks";

interface DataFilterProps {
  dsTable: Db.DbsTable;
  dsInfo: Db.DbSourceItem;
  filterItems: Filter.Item[];
  // 更新过滤值
  onUpdateItems: (items: Filter.Item[]) => void;
}

const DataFilter = (props: DataFilterProps) => {
  const { dsInfo, dsTable, filterItems, onUpdateItems } = props;
  // 国际化
  const i18n = useI18n();

  const dsColumns = dsTable?.columns || [];
  const { dbItems } = useDbs();
  const dsFilterOptions = useMemo(() => {
    return ds.getDsFilterOptionsByCols(
      dsColumns,
      dsInfo.dbId,
      dsTable.dbTableId,
      i18n.text,
      dbItems,
    );
  }, [dsColumns, i18n.locale, dbItems, dsInfo]);
  return (
    <div>
      <FatFilter
        onUpdateItems={onUpdateItems}
        options={dsFilterOptions}
        items={filterItems}
      />
    </div>
  );
};

export default DataFilter;
