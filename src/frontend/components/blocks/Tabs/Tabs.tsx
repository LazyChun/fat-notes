import React, { useMemo } from "react";
import styles from "./Tabs.less";
import classNames from "classnames";
import { BlockFrame, BlocksBox } from "../";
import { Tabs as FTabs } from "antd";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { useAppDispatch } from "reducers/store";
import { useI18n } from "hooks";
import { useSafeState } from "ahooks";
import { head } from "lodash";

const { TabPane } = FTabs;

interface TabsProps {
  item: Block.Item;
  inConfig?: boolean;
}
type TabPosition = "left" | "right" | "top" | "bottom";
type SizeType = "small" | "middle" | "large" | undefined;
type TabsType = "line" | "card" | "editable-card";
// 页签卡片
const Tabs = (props: TabsProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const tabs = item.options?.tabs;
  const [boxs, selectedBox] = useMemo(() => {
    const boxs = item?.options?.tabs?.boxs || [];
    const sBox = item?.options?.tabs?.selectedBox;
    return [boxs, sBox];
  }, [item.options?.tabs]);
  // 激活的key
  const [activeKey, setActiveKey] = useSafeState(
    selectedBox || head(boxs.map((b) => b.id))
  );
  // 更新box
  const handleUpdateWBox = (boxId: string, newBox: BlockOptions.TabBox) => {
    const newItem: Block.Item = {
      ...item,
      options: {
        ...item?.options,
        tabs: {
          ...item?.options?.tabs,
          boxs: boxs?.map((item) => {
            if (item.id === boxId) {
              return newBox;
            }
            return item;
          }),
        },
      },
    };
    dispatch(onUpdateBlock(newItem));
  };
  const [tabPosition, tabsSize, tabsType, destroyOnHidden, forceRender] =
    useMemo(() => {
      const tabPosition = (tabs?.tabsPosition || "top") as TabPosition;
      const size = (tabs?.tabsSize || "small") as SizeType;
      const type = tabs?.tabsType as TabsType;
      const destroyOnHidden = tabs?.destroyOnHidden;
      const forceRender = tabs.forceRender;
      return [tabPosition, size, type, destroyOnHidden, forceRender];
    }, [tabs]);

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={styles.container}>
        <FTabs
          className={styles.tabs}
          activeKey={activeKey}
          onTabClick={(key) => setActiveKey(key)}
          tabBarStyle={{ marginBottom: 4 }}
          centered={tabs?.tabsCentered}
          tabPosition={tabPosition}
          size={tabsSize}
          type={tabsType}
          destroyInactiveTabPane={destroyOnHidden}
        >
          {boxs.map((box, index) => {
            const tabNo = index + 1;
            return (
              <TabPane
                key={box.id}
                className={classNames(styles.tabPanel)}
                forceRender={forceRender}
                tab={
                  box?.customName ||
                  `${i18n.text("block.tabs.tabName")}${tabNo}`
                }
              >
                <BlocksBox
                  cols={item?.layout?.w}
                  blockId={item.id}
                  boardId={item.boardId}
                  wBox={box}
                  allowDrop={activeKey === box.id}
                  onUpdateWBox={(newBox) => handleUpdateWBox(box.id, newBox)}
                />
              </TabPane>
            );
          })}
        </FTabs>
      </div>
    </BlockFrame>
  );
};

export default Tabs;
