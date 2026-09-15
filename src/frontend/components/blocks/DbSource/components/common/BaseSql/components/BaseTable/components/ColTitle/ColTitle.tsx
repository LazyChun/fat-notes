import React, { useContext } from "react";
import classNames from "classnames";
import styles from "./ColTitle.less";
import { Dropdown } from "antd";
import { EllipsisText } from "components";
import { Tip } from "components";
import { useI18n } from "hooks";
import { MoreOutlined } from "@ant-design/icons";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { BlockContext } from "contexts";

interface ColTitleProps {
  // 数据源tableId
  tableId: string;
  // 数据源列
  col: Db.DbsColumn;
  onEditCol: (col?: Db.DbsColumn) => void;
}

const ColTitle = (props: ColTitleProps) => {
  const { tableId, col, onEditCol } = props;
  const i18n = useI18n();
  const { item } = useContext(BlockContext);
  const dsItems = useAppSelector((state) => state.ds.sources);
  const dbItems = useAppSelector((state) => state.db.items);
  const dispatch = useAppDispatch();
  const dsItem = dsItems.find(
    (ds) => ds.id === item?.options?.dbSource?.dsInfo?.id
  );
  const dbItem = dbItems.find((item) => item.id === dsItem?.dbId);
  const dbTables = item?.options?.dbSource?.dsInfo?.tables || [];
  const dsTable = dsItem?.tables?.find((t) => t.id === tableId);
  const dbTable = dbItem?.tables?.find((t) => t.id === dsTable?.dbTableId);
  const dbCol = dbTable?.columns?.find((c) => c.id === col?.dbColumnId);
  // 删除数据列
  const handleDelete = async () => {
    const deleteConfirm = await $.confirm(
      i18n.text("block.dbSource.editTable.column.delete.title"),
      i18n.text("block.dbSource.editTable.column.delete.text", {
        dbColName: col.name,
      })
    );
    if (deleteConfirm) {
      const newTables = dbTables.map((item) => {
        if (item.id === tableId) {
          return {
            ...item,
            columns: item.columns?.filter((i) => i.id !== col.id),
          };
        }
        return item;
      });
      dispatch(
        onUpdateEditBlock({
          path: "properties.dbSource.dbInfo.tables",
          value: newTables,
        })
      );
    }
  };
  return (
    <div className={classNames(styles.container)}>
      <EllipsisText>{col?.name}</EllipsisText>
      <div className={styles.dataType}>
        {i18n.text("common.dataType." + dbCol.dataType)}
      </div>
      <Dropdown
        trigger={["click"]}
        menu={{
          items: [
            {
              key: "edit",
              onClick: () => onEditCol(col),
              label: i18n.text("common.edit"),
            },
            {
              key: "delete",
              label: i18n.text("common.delete"),
              onClick: () => handleDelete(),
            },
          ],
        }}
      >
        <div className={classNames(styles.actions)}>
          <Tip text={i18n.text("block.dbSource.editTable.more")}>
            <MoreOutlined className={"moreActions"} />
          </Tip>
        </div>
      </Dropdown>
    </div>
  );
};

export default ColTitle;
