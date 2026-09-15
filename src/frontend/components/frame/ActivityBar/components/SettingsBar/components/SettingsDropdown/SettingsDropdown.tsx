import React, { ReactNode } from "react";
import { Dropdown } from "antd";
import { useI18n } from "hooks";
import styles from "./SettingsDropdown.less";
import classnames from "classnames";
import { useAppSelector } from "reducers/store";

interface SettingsDropdownProps {
  children: ReactNode;
}

// 设置下拉框
const SettingsDropdown = (props: SettingsDropdownProps) => {
  const { children } = props;
  // 国际化
  const i18n = useI18n();
  const layoutLeft = useAppSelector((state) => state.frame.layoutLeft);
  return (
    <Dropdown
      trigger={["click"]}
      classNames={{ root: classnames(styles.overlayClass) }}
      //placement={layoutLeft ? "bottomRight" : "bottomLeft"}
      placement={layoutLeft ? "top" : "topLeft"}
      styles={{
        root: layoutLeft ? { left: 48, bottom: 24 } : { right: 48, bottom: 24 },
      }}
      menu={{
        items: [
          {
            key: "profiles",
            type: "item",
            label: i18n.text("manage.profiles"),
          },
          { key: "settings", type: "item", label: i18n.text("manage.setting") },
          { key: "tasks", type: "item", label: i18n.text("manage.task") },
          {
            key: "themes",
            type: "item",
            label: i18n.text("manage.theme.change"),
          },
          { type: "divider" },
          {
            key: "update",
            type: "item",
            label: i18n.text("manage.checkUpdate"),
          },
        ],
      }}
    >
      <div>{children}</div>
    </Dropdown>
  );
};

export default SettingsDropdown;
