import React, { useMemo } from "react";
import { FatFilter } from "components";
import { dbSource } from "utils";
import { useI18n } from "hooks";
import { onUpdateFitler, onQueryTableData } from "reducers/frame/dbRowsSlice";
import { useAppDispatch, useAppSelector } from "reducers/store";

interface DataFilterProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
}

const DataFilter = (props: DataFilterProps) => {
  const { dbTable, dbItem } = props;
  const dbColumns = dbTable.columns || [];
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { filterItems } = useAppSelector((state) => state.dbRows);
  const dbItems = useAppSelector((state) => state.db.items);
  const dbFilterOptions = useMemo(() => {
    return dbSource.getFilterOptionsByCols(dbColumns, i18n.text, dbItems);
  }, [dbColumns, i18n.locale, dbItems]);
  const handleUpdateFilter = (items: Filter.Item[]) => {
    dispatch(onUpdateFitler(items));
    dispatch(onQueryTableData({ dbId: dbItem.id, dbTableId: dbTable.id }));
  };
  return (
    <div>
      <FatFilter
        options={dbFilterOptions}
        onUpdateItems={handleUpdateFilter}
        items={filterItems}
      />
    </div>
  );
};

export default DataFilter;
