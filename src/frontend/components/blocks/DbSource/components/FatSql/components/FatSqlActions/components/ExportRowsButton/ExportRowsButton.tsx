import React from "react";
import { IconButton, Tip } from "components";
import { ExportOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";

interface ExportRowsButtonProps {
  dsItem: Db.DbSourceItem;
  dsTable: Db.DbsTable;
}

const ExportRowsButton = (props: ExportRowsButtonProps) => {
  const { dsItem, dsTable } = props;
  const i18n = useI18n();
  return (
    <Tip text={i18n.text("db.row.export")}>
      <IconButton type={"icon"} size={24}>
        <ExportOutlined />
      </IconButton>
    </Tip>
  );
};

export default ExportRowsButton;
