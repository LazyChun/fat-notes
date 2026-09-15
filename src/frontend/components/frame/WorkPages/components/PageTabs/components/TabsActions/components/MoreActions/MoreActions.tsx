import React from "react";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { Dropdown, Menu } from "antd";
import { useI18n } from "hooks";
import styles from "./MoreActions.less";
import classNames from "classnames";

// 更多按钮
const MoreActions = () => {
  // 国际化
  const i18n = useI18n();
  return (
    <Dropdown
      classNames={{ root: classNames(styles.overlay) }}
      menu={{
        items: [
          {
            key: "lock",
            type: "item",
            label: i18n.text("workbench.tabs.more.lockPage"),
          },
          { type: "divider" },
          {
            key: "closeAll",
            type: "item",
            label: i18n.text("workbench.tabs.more.closeAll"),
            extra: "Ctrl+K W",
          },
          {
            key: "closeSaved",
            type: "item",
            label: i18n.text("workbench.tabs.more.closeSaved"),
            extra: "Ctrl+K U",
          },
          { type: "divider" },
          {
            key: "maxGroup",
            type: "item",
            label: i18n.text("workbench.tabs.more.maxGroup"),
          },
        ],
      }}
    >
      <div>
        <Icon size={16} button type={IconType.ELLIPSIS} />
      </div>
    </Dropdown>
  );
};

export default MoreActions;
