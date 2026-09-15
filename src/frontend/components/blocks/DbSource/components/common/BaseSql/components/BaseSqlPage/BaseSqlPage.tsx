import React from "react";
import styles from "./BaseSqlPage.less";
import classNames from "classnames";
import { DataFilter, BaseTable, EditColModal } from "../";
import { useAppSelector } from "reducers/store";
import { useSafeState } from "ahooks";

interface BaseSqlPageProps {
  item: Block.Item;
  dsTable: Db.DbsTable;
}

const BaseSqlPage = (props: BaseSqlPageProps) => {
  const { item, dsTable } = props;
  const currentWidget = item;
  const dsItems = useAppSelector((state) => state.ds.sources);
  const dbSource = currentWidget?.options?.dbSource;
  const dsInfo = dsItems.find((item) => item.id === dbSource?.dsInfo?.id);
  const [filterItems, setFilterItems] = useSafeState<Filter.Item[]>([]);
  const [editCol, setEditCol] = useSafeState<Db.DbsColumn>();
  return (
    <div className={classNames(styles.container)}>
      <DataFilter
        dsInfo={dsInfo}
        dsTable={dsTable}
        filterItems={filterItems}
        onUpdateItems={setFilterItems}
      />
      <BaseTable
        onEditDsCol={setEditCol}
        dsInfo={dsInfo}
        dsTable={dsTable}
        filterItems={filterItems}
      />
      <EditColModal
        open={!!editCol}
        onClose={() => setEditCol(undefined)}
        editItem={editCol}
        dsTableId={dsTable?.id}
      />
    </div>
  );
};

export default BaseSqlPage;
