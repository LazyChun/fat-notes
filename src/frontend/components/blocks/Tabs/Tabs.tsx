import React, { useMemo } from "react";
import styles from "./Tabs.less";
import classNames from "classnames";
import { BlockFrame, BlocksBox } from "../";
import { Tabs as FTabs } from "antd";
import type { TabsProps as AntdTabsProps } from "antd";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { useAppDispatch } from "reducers/store";
import { useI18n } from "hooks";
import { useSafeState } from "ahooks";
import { head } from "lodash";

interface TabsProps {
  item: Block.Item;
  inConfig?: boolean;
}
type SizeType = "small" | "middle" | "large" | undefined;
type TabsType = "line" | "card" | "editable-card";
type TabPlacement = NonNullable<AntdTabsProps["tabPlacement"]>;

const toTabPlacement = (position?: string): TabPlacement => {
  switch (position) {
    case "left":
      return "start";
    case "right":
      return "end";
    case "bottom":
      return "bottom";
    case "top":
    default:
      return "top";
  }
};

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
    selectedBox || head(boxs.map((b) => b.id)),
  );
  // 更新box
  const handleUpdateBox = (boxId: string, newBox: BlockOptions.TabBox) => {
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
  const [tabPlacement, tabsSize, tabsType, destroyOnHidden, forceRender] =
    useMemo(() => {
      const tabPlacement = toTabPlacement(tabs?.tabsPosition);
      const size = (tabs?.tabsSize || "small") as SizeType;
      const type = tabs?.tabsType as TabsType;
      const destroyOnHidden = tabs?.destroyOnHidden;
      const forceRender = tabs?.forceRender;
      return [tabPlacement, size, type, destroyOnHidden, forceRender] as const;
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
          tabPlacement={tabPlacement}
          size={tabsSize}
          type={tabsType}
          destroyOnHidden={destroyOnHidden}
          items={boxs.map((box, index) => {
            const tabNo = index + 1;
            return {
              key: box.id,
              className: classNames(styles.tabPanel),
              forceRender,
              label:
                box?.customName ||
                `${i18n.text("block.tabs.tabName")}${tabNo}`,
              children: (
                <BlocksBox
                  cols={item?.layout?.w}
                  blockId={item.id}
                  boardId={item.boardId}
                  box={box}
                  allowDrop={activeKey === box.id}
                  onUpdateBox={(newBox) => handleUpdateBox(box.id, newBox)}
                />
              ),
            };
          })}
        />
      </div>
    </BlockFrame>
  );
};

export default Tabs;
