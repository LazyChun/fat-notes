import React, { Key } from "react";
import { useAppSelector } from "reducers/store";
import styles from "./DbTagsValue.less";
import classNames from "classnames";
import { filter } from "utils";
import { Tag } from "antd";
import { Else, If, Then } from "react-if";
import { get } from "lodash";
import { EditOutlined } from "@ant-design/icons";
import { EntitySelector } from "components";

interface DbTagsValueProps {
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

const DbTagsValue = (props: DbTagsValueProps) => {
  const { value, col, inEdit, onUpdateValue, onEndEdit, colRows } = props;
  const entity = col.entity;

  const dbItems = useAppSelector((state) => state.db.items);
  const colDbItem = dbItems.find((item) => item.id === entity?.dbId);
  const colDbTable = colDbItem?.tables?.find((t) => t.id === entity?.dbTableId);
  let colRowKey = "ID";
  if (colDbItem.dbType !== "fatsql") {
    colRowKey = colDbTable?.columns?.find((c) => c.primary)?.name || "id";
  }
  const selectedValues = String(value).split(filter.valuesSplit());
  const records = colRows.filter((r) =>
    selectedValues.includes(String(r[colRowKey]))
  );
  const displayCol = colDbTable?.columns?.find(
    (item) => item.id === entity.displayCol
  );

  const hanldeSelect = (keys: Key[]) => {
    const value = keys.join(filter.valuesSplit());
    onUpdateValue(value);
    onEndEdit();
  };

  return (
    <div className={classNames(styles.container)}>
      <If condition={!inEdit}>
        <Then>
          <div className={styles.normalValue}>
            {records.map((item, index) => {
              return (
                <Tag key={index}>{get(item, displayCol.name) || "--"}</Tag>
              );
            })}
          </div>
        </Then>
        <Else>
          <div className={classNames(styles.editWrap)}>
            {records.map((item, index) => {
              return (
                <Tag color="#1677ff" key={index}>
                  {get(item, displayCol.name) || "--"}
                </Tag>
              );
            })}
            <EntitySelector
              dbId={colDbItem.id}
              dbTableId={colDbTable.id}
              single={false}
              searchDisplayCols={[displayCol.id]}
              selectedItems={records}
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

export default DbTagsValue;
