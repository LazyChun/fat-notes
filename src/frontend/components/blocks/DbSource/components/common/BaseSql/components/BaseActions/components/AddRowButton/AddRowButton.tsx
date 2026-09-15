/*
 * @Author: zhangchun
 * @Date: 2026-09-15 23:17:29
 * @Last Modified by:   zhangchun
 * @Last Modified time: 2026-09-15 23:17:29
 */
import React from "react";
import { Button } from "antd";
import { useI18n } from "hooks";
import { useSafeState } from "ahooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { PlusOutlined } from "@ant-design/icons";
import { onAddRows } from "reducers/frame/dbRowsSlice";
import { head } from "lodash";
import { dbSource } from "utils";

interface AddRowButtonProps {
  dsItem: Db.DbSourceItem;
  dsTable: Db.DbsTable;
  items: Db.DbRow[];
  onQuery: () => void;
}

const AddRowButton = (props: AddRowButtonProps) => {
  const { dsItem, dsTable, onQuery, items } = props;
  // 国际化
  const i18n = useI18n();
  const dbItems = useAppSelector((state) => state.db.items);
  const dbItem = dbItems?.find((item) => item.id === dsItem.dbId);
  const dbTable = dbItem?.tables?.find((t) => t.id === dsTable?.dbTableId);
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useSafeState(false);

  const handleAddRow = async () => {
    setLoading(true);
    const targetRow = head(items);
    const newRow = dbSource.getFatsqlDefaultRow(dbTable.columns);
    await dispatch(
      onAddRows({
        dbId: dbItem.id,
        dbTableId: dbTable.id,
        insertType: "before",
        targetRowId: targetRow ? Number(targetRow.id) : undefined,
        newItems: [newRow],
      }),
    );
    onQuery();
    setLoading(false);
  };
  return (
    <Button
      size={"small"}
      loading={loading}
      icon={<PlusOutlined />}
      type={"primary"}
      onClick={() => handleAddRow()}
    >
      {i18n.text("db.row.add")}
    </Button>
  );
};

export default AddRowButton;
