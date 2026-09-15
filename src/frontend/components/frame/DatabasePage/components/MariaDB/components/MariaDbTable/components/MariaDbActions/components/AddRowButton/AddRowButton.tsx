import React from "react";
import { Button } from "antd";
import { useI18n } from "hooks";
import { useSafeState } from "ahooks";
import { useAppDispatch } from "reducers/store";
import { PlusOutlined } from "@ant-design/icons";
import { onAddRows } from "reducers/frame/dbRowsSlice";
import { head } from "lodash";
import { dbSource } from "utils";

interface AddRowButtonProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
}

const AddRowButton = (props: AddRowButtonProps) => {
  const { dbItem, dbTable } = props;
  // 国际化
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useSafeState(false);
  // 添加行
  const handleAddRow = async () => {
    setLoading(true);
    const newRow = dbSource.getMariaDbDefaultRow(dbTable.columns);
    await dispatch(
      onAddRows({
        dbId: dbItem.id,
        dbTableId: dbTable.id,
        insertType: "before",
        newItems: [newRow],
      })
    );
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
