import { EllipsisText, EntitySelector } from "components";
import { get, head } from "lodash";
import React, { Key } from "react";
import { Else, If, Then } from "react-if";
import { useAppSelector } from "reducers/store";
import styles from "./DbEntityValue.less";
import classNames from "classnames";
import { EditOutlined } from "@ant-design/icons";

interface DbEntityValueProps {
  col: Db.DbColumn;
  value: string | number;
  record: Db.DbRow;
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
  inEdit: boolean;
  onUpdateValue: (value: Key | null) => void;
  onEndEdit: () => void;
  colRows: Db.DbRow[];
}

const DbEntityValue = (props: DbEntityValueProps) => {
  const { value, col, inEdit, onUpdateValue, onEndEdit, colRows } = props;
  const entity = col.entity;

  const dbItems = useAppSelector((state) => state.db.items);
  const colDbItem = dbItems.find((item) => item.id === entity?.dbId);
  const colDbTable = colDbItem?.tables?.find((t) => t.id === entity?.dbTableId);
  let colRowKey = "ID";
  if (colDbItem.dbType !== "fatsql") {
    colRowKey = colDbTable?.columns?.find((c) => c.primary)?.name || "id";
  }
  const record = colRows.find((r) => String(r[colRowKey]) === String(value));
  const displayCol = colDbTable?.columns?.find(
    (item) => item.id === entity.displayCol
  );
  const showValue = get(record, displayCol?.name) || "--";
  const hanldeSelect = (keys: Key[]) => {
    onUpdateValue(head(keys));
    onEndEdit();
  };

  return (
    <div className={classNames(styles.container)} style={{ width: "100%" }}>
      <If condition={!inEdit}>
        <Then>
          <EllipsisText title={showValue}>
            <span className={classNames(styles.normalValue)}>{showValue}</span>
          </EllipsisText>
        </Then>
        <Else>
          <div className={classNames(styles.editWrap)}>
            <div className={classNames(styles.editValue)}>
              <EllipsisText title={showValue}>{showValue}</EllipsisText>
            </div>
            <EntitySelector
              dbId={colDbItem.id}
              dbTableId={colDbTable.id}
              single={true}
              searchDisplayCols={[displayCol.id]}
              selectedItems={[record]}
              displayCol={displayCol.name}
              onSelect={hanldeSelect}
              onClose={() => onEndEdit()}
            >
              <EditOutlined style={{ cursor: "pointer" }} />
            </EntitySelector>
          </div>
        </Else>
      </If>
    </div>
  );
};

export default DbEntityValue;
