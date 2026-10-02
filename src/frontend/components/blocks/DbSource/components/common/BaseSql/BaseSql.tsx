import React from "react";
import styles from "./BaseSql.less";
import classNames from "classnames";
import { BaseSqlPage, DsTableItem, EditTableModal } from "./components";
import { FatTabs } from "components";
import { If, Then, Else } from "react-if";
import { Button } from "antd";
import { basic } from "utils";
import { useI18n, useValidForm } from "hooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { head, isEmpty } from "lodash";
import { useSafeState } from "ahooks";
import { onAddBlock } from "reducers/block/blockEditSlice";

interface BaseSqlProps {
  item: Block.Item;
}

const BaseSql = (props: BaseSqlProps) => {
  const { item } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentWidget = item;
  const [editTable, setEditTable] = useSafeState<Db.DbsTable>();

  // tab方位
  const position = currentWidget?.options?.dbSource?.tabsPosition;
  const dbSource = currentWidget?.options?.dbSource;
  const dsInfo = dbSource?.dsInfo;
  const sources = useAppSelector((state) => state.ds.sources);
  const dsItem = sources.find((item) => item.id === dsInfo.id);
  // 数据源数据表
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
    <div className={classNames(styles.container)}>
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
            sortable
            tabPlacement={
              position === "left"
                ? "start"
                : position === "right"
                  ? "end"
                  : position === "bottom"
                    ? "bottom"
                    : "top"
            }
            activeKey={activeTab}
            items={tables.map((tb) => {
              return {
                key: tb?.id,
                label: (
                  <DsTableItem
                    dsTable={tb}
                    onEdit={setEditTable}
                    onActiveTab={setActiveTab}
                  />
                ),
                children: <BaseSqlPage item={item} dsTable={tb} />,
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
    </div>
  );
};

export default BaseSql;
