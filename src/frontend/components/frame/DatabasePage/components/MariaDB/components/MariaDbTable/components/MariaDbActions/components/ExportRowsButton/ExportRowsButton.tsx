import React from "react";
import { IconButton, Tip } from "components";
import { ExportOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";

interface ExportRowsButtonProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
}

const ExportRowsButton = (props: ExportRowsButtonProps) => {
  const { dbItem, dbTable } = props;
  const i18n = useI18n();
  const selectedKeys = useAppSelector((state) => state.dbRows.selectedKeys);
  const selectedIds = selectedKeys.map((key) => Number(key));

  return (
    <Tip text={i18n.text("db.row.export")}>
      <IconButton type={"icon"} size={24}>
        <ExportOutlined />
      </IconButton>
    </Tip>
  );
};

export default ExportRowsButton;
