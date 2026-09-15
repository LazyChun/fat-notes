import React, { Key, useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./DatabaseList.less";
import { LevelTree } from "components";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { dbSource } from "utils";
import {
  DatabaseItem,
  DatabaseTable,
  DatabaseEditModal,
  AddDatabaseButton,
  DbTableEditModal,
} from "./components";
import {
  onExpandKeys,
  onSelectDbTable,
  onSyncDb,
} from "reducers/frame/dbSlice";
import { onClearData } from "reducers/frame/dbRowsSlice";
import { head } from "lodash";

const DatabaseList = () => {
  const dbState = useAppSelector((state) => state.db);
  const { loading, items, expandedDbKeys, activeDbKey } = dbState;
  const dispatch = useAppDispatch();
  // 更新keys
  const hanldeExpandKeys = (keys: Key[]) => {
    dispatch(onExpandKeys(keys));
  };
  // 选中数据表
  const handleSelect = (key: Key) => {
    dispatch(onClearData({}));
    dispatch(onSelectDbTable(key));
  };
  const staticDbs = useMemo(() => {
    return items.filter((item) => item.dbType !== "fatsql");
  }, [JSON.stringify(items)]);
  useEffect(() => {
    if (staticDbs.find((db) => db.id === activeDbKey)) {
      dispatch(onSyncDb({ id: activeDbKey }));
    }
  }, [JSON.stringify(staticDbs), activeDbKey]);
  return (
    <div className={classNames(styles.container)}>
      <LevelTree
        expandedKeys={expandedDbKeys}
        draggable={false}
        onExpand={hanldeExpandKeys}
        onSelect={(keys) => handleSelect(head(keys))}
        activeKey={activeDbKey}
        treeData={dbSource.databasesToTreeData(items, (dbItem, table) => {
          return table ? (
            <DatabaseTable database={dbItem} table={table} />
          ) : (
            <DatabaseItem database={dbItem} />
          );
        })}
      />
      <AddDatabaseButton />
      <DatabaseEditModal />
      <DbTableEditModal />
    </div>
  );
};

export default DatabaseList;
