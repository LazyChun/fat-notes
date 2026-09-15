import React from "react";
import classNames from "classnames";
import styles from "./ColTitle.less";
import { Dropdown } from "antd";
import { EllipsisText } from "components";
import { Tip } from "components";
import { useI18n } from "hooks";
import { MoreOutlined } from "@ant-design/icons";
import { useAppDispatch } from "reducers/store";
import { onDeleteDbTableCol } from "reducers/frame/dbSlice";
import { If, Else, Then } from "react-if";

interface ColTitleProps {
  tableId: string;
  col: Db.DbColumn;
  dbId: string;
  onEditCol: (col?: Db.DbColumn) => void;
}

const ColTitle = (props: ColTitleProps) => {
  const { tableId, col, onEditCol, dbId } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();

  // 删除数据列
  const handleDelete = async () => {
    const deleteConfirm = await $.confirm(
      i18n.text("block.dbSource.editTable.column.delete.title"),
      i18n.text("block.dbSource.editTable.column.delete.text", {
        dbColName: col.name,
      })
    );
    if (deleteConfirm) {
      dispatch(
        onDeleteDbTableCol({ id: col.id, dbId: dbId, dbTableId: tableId })
      );
    }
  };
  return (
    <div className={classNames(styles.container)}>
      <EllipsisText>{col?.name}</EllipsisText>
      <div className={styles.dataType}>
        {i18n.text("common.dataType." + col.dataType)}
      </div>
      <If condition={col?.name !== "ID"}>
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
        </Then>
        <Else>
          <div></div>
        </Else>
      </If>
    </div>
  );
};

export default ColTitle;
