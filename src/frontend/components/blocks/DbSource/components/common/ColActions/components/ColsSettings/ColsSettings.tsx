import React, { ReactNode } from "react";
import { DsTableColsSettings } from "components";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onUpdateDsCols } from "reducers/block/dsSlice";
import { useSafeState } from "ahooks";
import { Spin } from "antd";

interface ColsSettingsProps {
  children: ReactNode;
  dsTable: Db.DbsTable;
  dsInfo: Db.DbSourceItem;
}

const ColsSettings = (props: ColsSettingsProps) => {
  const { dsInfo, dsTable, children } = props;
  const dispatch = useAppDispatch();
  const dbItems = useAppSelector((state) => state.db.items);
  const dbItem = dbItems.find((item) => item.id === dsInfo.dbId);
  const dbTable = dbItem.tables?.find((t) => t.id === dsTable.dbTableId);
  const cols = dbTable?.columns || [];
  const dsCols = dsTable?.columns || [];
  const [loading, setLoading] = useSafeState(false);
  // 修改cols
  const handleUpdateCols = async (cols: string[]) => {
    setLoading(true);
    await dispatch(
      onUpdateDsCols({ dsId: dsInfo.id, dsTableId: dsTable.id, dbColIds: cols })
    );
    setLoading(false);
  };

  return (
    <DsTableColsSettings
      dsCols={dsCols}
      cols={cols}
      onOk={(cols) => handleUpdateCols(cols)}
    >
      <div>
        <Spin spinning={loading}>{children}</Spin>
      </div>
    </DsTableColsSettings>
  );
};

export default ColsSettings;
