import React from "react";
import { DisplayCollapse } from "../../../Common";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { useI18n } from "hooks";
import styles from "./TabItems.less";
import { AddTabItem, TabItem } from "./components";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { basic } from "utils";

// 页签单项配置
const TabItems = () => {
  const i18n = useI18n();
  const tabBoxs = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.tabs?.boxs
  );
  const dispatch = useAppDispatch();

  const handleDeleteTab = (tabId: string) => {
    const boxs = tabBoxs?.filter((item) => item.id !== tabId) || [];
    dispatch(
      onUpdateEditBlock({
        path: "options.tabs.boxs",
        value: boxs,
      })
    );
  };
  const handleUpdateTab = (
    tabId: string,
    key: keyof BlockOptions.TabBox,
    value: string
  ) => {
    const neboxs =
      tabBoxs?.map((item) => {
        if (item.id === tabId) {
          return { ...item, [key]: value };
        }
        return item;
      }) || [];
    dispatch(
      onUpdateEditBlock({
        path: "options.tabs.boxs",
        value: neboxs,
      })
    );
  };

  // 添加tabBox
  const handleAdd = () => {
    const newTabBox: BlockOptions.TabBox = {
      id: basic.uuid(),
      blocks: [],
    };
    dispatch(
      onUpdateEditBlock({
        path: "options.tabs.boxs",
        value: tabBoxs.concat(newTabBox),
      })
    );
  };
  return (
    <DisplayCollapse
      defaultExpand={true}
      title={i18n.text("block.tabs.display.tabItems")}
    >
      <div className={styles.container}>
        {tabBoxs?.map((box, index) => {
          return (
            <TabItem
              key={box.id}
              tab={box}
              index={index}
              tabsLength={tabBoxs?.length || 0}
              onRemove={handleDeleteTab}
              onUpdateTab={(key, value) => handleUpdateTab(box.id, key, value)}
            />
          );
        })}
        <AddTabItem onAdd={handleAdd} />
      </div>
    </DisplayCollapse>
  );
};

export default TabItems;
