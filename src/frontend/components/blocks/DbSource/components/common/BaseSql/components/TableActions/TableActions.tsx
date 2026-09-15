import React, { useContext } from "react";
import classNames from "classnames";
import styles from "./TableActions.less";
import { Dropdown } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { MoreOutlined } from "@ant-design/icons";
import { Tip } from "components";
import { last } from "lodash";
import { BlockContext } from "contexts";

interface TableActionsProps {
  dbTable: Db.DbsTable;
  onEdit: (dbTable: Db.DbsTable) => void;
  onActiveTab: (activeTab: string) => void;
}

const TableActions = (props: TableActionsProps) => {
  const { onEdit, dbTable, onActiveTab } = props;
  const i18n = useI18n();
  const { item } = useContext(BlockContext);
  const dispatch = useAppDispatch();
  const dbTables = item?.options?.dbSource?.dsInfo?.tables || [];

  // 删除文件
  const handleDelete = async () => {
    const deleteConfirm = await $.confirm(
      i18n.text("block.dbSource.editTable.delete.title"),
      i18n.text("block.dbSource.editTable.delete.text", {
        tableName: dbTable.name,
      })
    );
    if (deleteConfirm) {
      const newTables = dbTables.filter((item) => item.id !== dbTable.id);
      dispatch(
        onUpdateEditBlock({
          path: "properties.dbSource.dbInfo.tables",
          value: newTables,
        })
      );
      onActiveTab(last(newTables)?.id);
    }
  };
  return (
    <Dropdown
      trigger={["click"]}
      menu={{
        items:
          dbTables.length > 1
            ? [
                {
                  key: "edit",
                  onClick: () => onEdit(dbTable),
                  label: i18n.text("common.edit"),
                },
                {
                  key: "delete",
                  label: i18n.text("common.delete"),
                  onClick: () => handleDelete(),
                },
              ]
            : [
                {
                  key: "edit",
                  onClick: () => onEdit(dbTable),
                  label: i18n.text("common.edit"),
                },
              ],
      }}
    >
      <div className={classNames(styles.container)}>
        <Tip text={i18n.text("block.dbSource.editTable.more")}>
          <MoreOutlined className={"moreActions"} />
        </Tip>
      </div>
    </Dropdown>
  );
};

export default TableActions;
