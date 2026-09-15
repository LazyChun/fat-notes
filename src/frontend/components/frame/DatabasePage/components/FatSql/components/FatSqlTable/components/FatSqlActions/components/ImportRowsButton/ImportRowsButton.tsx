import React from "react";
import { ImportOutlined } from "@ant-design/icons";
import { IconButton, Tip } from "components";
import { useI18n } from "hooks";

interface ImportRowsButtonProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
}

const ImportRowsButton = (props: ImportRowsButtonProps) => {
  const i18n = useI18n();
  return (
    <Tip text={i18n.text("db.row.import")}>
      <IconButton type="icon" size={24}>
        <ImportOutlined />
      </IconButton>
    </Tip>
  );
};

export default ImportRowsButton;
