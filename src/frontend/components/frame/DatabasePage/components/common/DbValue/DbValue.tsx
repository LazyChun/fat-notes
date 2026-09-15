import React, { useMemo } from "react";
import styles from "./DbValue.less";
import { Tip, IconButton } from "components";
import classNames from "classnames";
import {
  DbBooleanValue,
  DbDateValue,
  DbNumberValue,
  DbTextValue,
  DbEntityValue,
  DbTagsValue,
} from "./components";
import { Switch, Case, Default } from "react-if";
import { useSafeState } from "ahooks";
import { onUpdateTableRow } from "reducers/frame/dbRowsSlice";
import { useAppDispatch } from "reducers/store";
import { MinusCircleOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { get } from "lodash";

interface DbValueProps {
  col: Db.DbColumn;
  value: string | number;
  record: Db.DbRow;
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
  colRows?: Db.DbRow[];
  idKey?: string;
}

// 数据值
const DbValue = (props: DbValueProps) => {
  const { col, dbItem, dbTable, record, idKey = "ID", colRows = [] } = props;
  // 是否是编辑状态
  const [inEdit, setInEdit] = useSafeState(false);
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  // 更新数据值
  const handleUpdateRow = async (value: string | number | null) => {
    const successed = await dispatch(
      onUpdateTableRow({
        dbId: dbItem.id,
        dbTableId: dbTable.id,
        id: Number(get(record, idKey)),
        params: { [col.name]: value },
      })
    );
    if (successed) {
      setInEdit(false);
    }
  };

  // 删除按钮
  const deleteIcon = useMemo(() => {
    if (col?.required) {
      return null;
    }
    return (
      <Tip text={i18n.text("db.row.delete")}>
        <IconButton onClick={() => handleUpdateRow(null)} type="icon" size={20}>
          <MinusCircleOutlined />
        </IconButton>
      </Tip>
    );
  }, [col?.required]);
  return (
    <div
      className={classNames(styles.container)}
      onDoubleClick={() => {
        setInEdit(true);
      }}
    >
      <Switch>
        <Case condition={col?.dataType === "date"}>
          <DbDateValue
            {...props}
            inEdit={inEdit}
            onUpdateValue={handleUpdateRow}
            deleteIcon={deleteIcon}
            onEndEdit={() => setInEdit(false)}
          />
        </Case>
        <Case condition={col?.dataType === "number"}>
          <DbNumberValue
            {...props}
            inEdit={inEdit}
            onUpdateValue={handleUpdateRow}
            onEndEdit={() => setInEdit(false)}
          />
        </Case>
        <Case condition={col?.dataType === "boolean"}>
          <DbBooleanValue
            {...props}
            inEdit={inEdit}
            onUpdateValue={handleUpdateRow}
            onEndEdit={() => setInEdit(false)}
            deleteIcon={deleteIcon}
          />
        </Case>
        <Case condition={col?.dataType === "entity"}>
          <DbEntityValue
            {...props}
            inEdit={inEdit}
            onUpdateValue={handleUpdateRow}
            onEndEdit={() => setInEdit(false)}
            colRows={colRows}
          />
        </Case>
        <Case condition={col?.dataType === "tags"}>
          <DbTagsValue
            {...props}
            inEdit={inEdit}
            onUpdateValue={handleUpdateRow}
            onEndEdit={() => setInEdit(false)}
            colRows={colRows}
          />
        </Case>
        <Default>
          <DbTextValue
            {...props}
            inEdit={inEdit}
            deleteIcon={deleteIcon}
            onUpdateValue={handleUpdateRow}
            onEndEdit={() => setInEdit(false)}
          />
        </Default>
      </Switch>
    </div>
  );
};

export default DbValue;
