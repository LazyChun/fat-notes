import React, { useEffect } from "react";
import classNames from "classnames";
import styles from "./FatSql.less";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { useI18n, useValidForm } from "hooks";
import {
  FatSqlTable,
  AddTableBtn,
  EditTableModal,
  DbTableItem,
} from "./components";
import {
  onUpdateEditBlock,
  onAddBlock,
} from "reducers/block/blockEditSlice";
import { dbSource as dbsUtils } from "utils";
import { FatTabs } from "components";
import { useSafeState } from "ahooks";
import { head, isEmpty } from "lodash";
import { If, Then, Else } from "react-if";
import { Button } from "antd";
import { basic } from "utils";

interface FatSqlProps {
  item: Block.Item;
}

const FatSql = (props: FatSqlProps) => {
  const { item } = props;
  const i18n = useI18n();

  const [editTable, setEditTable] = useSafeState<Db.DbsTable>();

  const dispatch = useAppDispatch();
  const currentWidget = item;
  // tab方位
  const position = currentWidget?.options?.dbSource?.tabsPosition;
  const dbSource = currentWidget?.options?.dbSource;
  const dsInfo = dbSource?.dsInfo;
  const sources = useAppSelector((state) => state.ds.sources);
  const dsItem = sources.find((item) => item.id === dsInfo.id);
  const tables = dsItem?.tables || [];
  const [activeTab, setActiveTab] = useSafeState(head(tables)?.id);
  const { onValid } = useValidForm();

  // 添加第一个数据源表  要先校验通过保存
  const handleAddFirstTable = async () => {
    let widgetId = currentWidget.id;
    // 如果是新建的卡片，先校验保存
    if (basic.isNewId(currentWidget?.id)) {
      const valid = await onValid();
      if (!valid) {
        $.error(i18n.text("block.dbSource.button.addTable.add.valid.error"));
        return;
      } else {
        const resp = await dispatch(onAddBlock({ fromSaveButton: false }));
        // @ts-ignore
        widgetId = resp.payload?.id;
      }
    }
    setEditTable({ id: "new", dbTableId: "new", name: "" });
  };

  return (
    <>
      <If condition={isEmpty(tables)}>
        <Then>
          <div className={styles.empty}>
            <Button type={"primary"} onClick={() => handleAddFirstTable()}>
              {i18n.text("block.dbSource.button.addTable")}
            </Button>
          </div>
        </Then>
        <Else>
          <FatTabs
            size={"small"}
            hideAdd={false}
            className={styles.container}
            tabPlacement={
              position === "left"
                ? "start"
                : position === "right"
                  ? "end"
                  : position === "bottom"
                    ? "bottom"
                    : "top"
            }
            onEdit={() => {}}
            activeKey={activeTab}
            onChange={(activeKey) => setActiveTab(activeKey)}
            sortable
            tabBarExtraContent={
              <div className={classNames(styles.extraContent)}>
                <AddTableBtn
                  onShow={() =>
                    setEditTable({ id: "new", name: "", dbTableId: "" })
                  }
                />
              </div>
            }
            items={tables.map((tb) => {
              return {
                key: tb?.id,
                label: (
                  <DbTableItem
                    dsItem={dsItem}
                    dsTable={tb}
                    onEdit={setEditTable}
                    onActiveTab={setActiveTab}
                  />
                ),
                children: <FatSqlTable dsInfo={dsInfo} dsTable={tb} />,
              };
            })}
          />
        </Else>
      </If>

      <EditTableModal
        open={!!editTable}
        editItem={editTable}
        onActiveTab={setActiveTab}
        onClose={() => setEditTable(undefined)}
      />
    </>
  );
};

export default FatSql;
