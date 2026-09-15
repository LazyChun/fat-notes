import React from "react";
import { SyncOutlined } from "@ant-design/icons";
import { IconButton, Tip } from "components";
import { useI18n } from "hooks";
import { onSyncDb } from "reducers/frame/dbSlice";
import { onQueryTableData } from "reducers/frame/dbRowsSlice";
import { useAppDispatch } from "reducers/store";
import { useSafeState } from "ahooks";

interface SyncDbButtonProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
}

const SyncDbButton = (props: SyncDbButtonProps) => {
  const { dbItem, dbTable } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useSafeState(false);
  // 刷新数据库
  const syncDb = async () => {
    setLoading(true);
    await dispatch(onSyncDb({ id: dbItem.id }));
    // 查询数据
    await dispatch(
      onQueryTableData({ dbId: dbItem.id, dbTableId: dbTable.id })
    );
    setLoading(false);
  };
  return (
    <Tip text={i18n.text("db.sync")}>
      <IconButton
        onClick={() => (loading ? null : syncDb())}
        type="icon"
        size={24}
        loading={loading}
      >
        <SyncOutlined />
      </IconButton>
    </Tip>
  );
};

export default SyncDbButton;
