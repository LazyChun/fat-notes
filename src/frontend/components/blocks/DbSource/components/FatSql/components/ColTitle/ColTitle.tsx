import React, { useContext, useMemo } from "react";
import classNames from "classnames";
import styles from "./ColTitle.less";
import { Dropdown } from "antd";
import { EllipsisText } from "components";
import { Tip } from "components";
import { useI18n } from "hooks";
import { MoreOutlined } from "@ant-design/icons";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { BlockContext } from "contexts";
import { If, Else, Then } from "react-if";
import { onDeleteFatSqlDsCol } from "reducers/block/dsSlice";
import { onLoadDatabases } from "reducers/frame/dbSlice";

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
      await dispatch(
        onDeleteFatSqlDsCol({
          dsId: dsItem.id,
          dsColId: col.id,
          dsTableId: dsTable.id,
        })
      );
      dispatch(onLoadDatabases());
    }
  };
  // 是否是id 如果是id,不让编辑或删除列
  const isId = useMemo(() => {
    if (dsTable?.privateDbTable && dbCol?.name === "ID") {
      return true;
    }
    if (
      !dsTable?.privateDbTable &&
      (dbCol?.name === "id" || dbCol?.name === "ID")
    ) {
      return true;
    }
    return false;
  }, [dbCol, dsTable]);
  return (
    <div className={classNames(styles.container)}>
      <EllipsisText>{col?.name}</EllipsisText>
      <div className={classNames(styles.dataType)}>
        {dbCol?.dataType
          ? i18n.text("common.dataType." + dbCol?.dataType)
          : "--"}
      </div>
      <If condition={!isId}>
        <Then>
          <Dropdown
            trigger={["click"]}
            menu={{
              items: [
                {
                  key: "edit",
                  onClick: () => onEditCol(col),
                  label: i18n.text("common.edit"),
                },
                dsTable?.privateDbTable
                  ? {
                      key: "delete",
                      label: i18n.text("common.delete"),
                      onClick: () => handleDelete(),
                    }
                  : undefined,
              ].filter((item) => item),
            }}
          >
            <div className={classNames(styles.actions)}>
              <Tip text={i18n.text("block.dbSource.editTable.more")}>
                <MoreOutlined className={"moreActions"} />
              </Tip>
            </div>
          </Dropdown>
        </Then>
        <Else>
          <div></div>
        </Else>
      </If>
    </div>
  );
};

export default ColTitle;
