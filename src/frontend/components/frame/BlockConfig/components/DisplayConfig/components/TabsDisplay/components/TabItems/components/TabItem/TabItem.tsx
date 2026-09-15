import React from "react";
import { DisplayBox, DisplayHighLight } from "../../../../../Common";
import { useI18n } from "hooks";
import styles from "./TabItem.less";
import { Input, Space } from "antd";
import { Icon } from "components";
import { IconType } from "enums";
import { isEmpty } from "lodash";
import { When } from "react-if";

interface TabItemProps {
  tab: BlockOptions.TabBox;
  index: number;
  onUpdateTab: (key: keyof BlockOptions.TabBox, value: string) => void;
  onRemove: (tabId: string) => void;
  tabsLength: number;
}

const TabItem = (props: TabItemProps) => {
  const { tab, index, onUpdateTab, onRemove, tabsLength } = props;
  const i18n = useI18n();

  // 删除页签
  const hanldeDelete = async () => {
    if (isEmpty(tab?.blocks)) {
      onRemove(tab?.id);
      return;
    }
    const confirmed = await $.confirm(
      i18n.text("block.tabs.display.tabItem.delete.title"),
      i18n.text("block.tabs.display.tabItem.delete.hint")
    );
    if (confirmed) {
      onRemove(tab?.id);
    }
  };

  return (
    <DisplayBox className={styles.container}>
      <div className={styles.box}>
        <div className={styles.content}>
          <Input
            placeholder={i18n.text("block.tabs.tabName") + (index + 1)}
            value={tab?.customName}
            maxLength={100}
            onChange={(e) => onUpdateTab("customName", e.target.value)}
          />
        </div>
        <div className={styles.remove}>
          <When condition={tabsLength > 1}>
            <Icon
              size={16}
              onClick={() => hanldeDelete()}
              type={IconType.TRASH}
              button
            />
          </When>
        </div>
      </div>
    </DisplayBox>
  );
};

export default TabItem;
