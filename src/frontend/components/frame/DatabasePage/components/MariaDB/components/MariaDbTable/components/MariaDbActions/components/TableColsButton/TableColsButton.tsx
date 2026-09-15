import React, { useMemo } from "react";
import { TableColsSettings } from "components";
import { difference, isEmpty } from "lodash";
import { useAppDispatch } from "reducers/store";
import { onSaveHideCols } from "reducers/frame/dbSlice";
interface TableColsButtonProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
}

const TableColsButton = (props: TableColsButtonProps) => {
  const { dbItem, dbTable } = props;
  // 展示的cols
  const showCols = useMemo(() => {
    return (
      dbTable.columns
        ?.filter((col) => !dbTable.dbHiddenColumns?.includes(col.id))
        ?.map((col) => col.id) || []
    );
  }, [dbTable.columns, dbTable.dbHiddenColumns]);
  const dispatch = useAppDispatch();

  // 更新列配置
  const hanldeUpdate = async (colIds: string[]) => {
    const diffs = difference(showCols, colIds);
    // 如果显示列未改，不做任何操作
    if (isEmpty(diffs) && showCols.length === colIds.length) {
      return;
    }

    const hideCols = dbTable.columns
      .filter((item) => !colIds.includes(item.id))
      .map((item) => item.id);
    dispatch(
      onSaveHideCols({
        dbId: dbItem.id,
        dbTableId: dbTable.id,
        colIds: hideCols,
      })
    );
  };
  return (
    <TableColsSettings
      cols={dbTable.columns}
      showCols={showCols}
      onResetDefault={() =>
        hanldeUpdate(dbTable.columns.map((item) => item.id))
      }
      onOk={(values) => hanldeUpdate(values)}
    />
  );
};

export default TableColsButton;
