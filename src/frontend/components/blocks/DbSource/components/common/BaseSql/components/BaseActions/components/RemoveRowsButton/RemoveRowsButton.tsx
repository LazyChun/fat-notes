import React, { Key } from "react";
import { useI18n } from "hooks";
import { Button } from "antd";
import { onDeleteRows } from "reducers/frame/dbRowsSlice";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { useSafeState } from "ahooks";
import { isEmpty } from "lodash";
import { Tip } from "components";

interface RemoveRowsButtonProps {
  dsItem: Db.DbSourceItem;
  dsTable: Db.DbsTable;
  selectedKeys: Key[];
  onQuery: () => void;
}

// 批量删除按钮
const RemoveRowsButton = (props: RemoveRowsButtonProps) => {
  const { dsItem, dsTable, selectedKeys, onQuery } = props;
  const dbItems = useAppSelector((state) => state.db.items);
  const dbItem = dbItems?.find((item) => item.id === dsItem.dbId);
  const dbTable = dbItem?.tables?.find((t) => t.id === dsTable?.dbTableId);
  // 国际化
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useSafeState(false);

  // 批量删除数据
  const handleDelete = async () => {
    const confirmed = await $.confirm(
      i18n.text("db.row.delete.confirm"),
      i18n.text("db.row.batchDelete.confirm")
    );
    if (!confirmed) {
      return;
    }
    setLoading(true);
    await dispatch(
      onDeleteRows({
        dbId: dbItem.id,
        dbTableId: dbTable.id,
        ids: selectedKeys.map((key) => Number(key)),
      })
    );
    onQuery();
    setLoading(false);
  };

  return isEmpty(selectedKeys) ? (
    <Tip text={i18n.text("common.dbTables.rows.deleteHint")}>
      <Button loading={loading} size={"small"} disabled={isEmpty(selectedKeys)}>
        {i18n.text("db.row.delete")}
      </Button>
    </Tip>
  ) : (
    <Button
      loading={loading}
      size={"small"}
      disabled={isEmpty(selectedKeys)}
      onClick={() => !loading && handleDelete()}
    >
      {i18n.text("db.row.delete")}
    </Button>
  );
};

export default RemoveRowsButton;
