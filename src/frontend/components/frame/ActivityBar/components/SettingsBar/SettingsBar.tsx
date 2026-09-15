import React from "react";
import styles from "./SettingsBar.less";
import classnames from "classnames";
import { MenuItem } from "../";
import { IconType, ActiveMenuType } from "enums";
import { SettingsDropdown } from "./components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onActiveMenu } from "reducers/frame/frameSlice";

interface SettingsBarProps {
  inLeft: boolean;
}

// 设置栏位
const SettingsBar = (props: SettingsBarProps) => {
  const { inLeft } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  // 选中菜单
  const handleSelectMenu = (menuKey: string) => {
    dispatch(onActiveMenu(menuKey));
  };
  return (
    <div className={classnames(styles.container)}>
      <MenuItem
        isDark
        inLeft={inLeft}
        menuKey={ActiveMenuType.AI}
        onSelect={handleSelectMenu}
        iconType={IconType.AI2}
        title={i18n.text("common.main.menu.ai.hint")}
      />
      <MenuItem
        isDark
        inLeft={inLeft}
        menuKey={ActiveMenuType.USER}
        onSelect={handleSelectMenu}
        iconType={IconType.ACCOUNT}
        title={i18n.text("common.main.menu.account.hint")}
      />
      <MenuItem
        isDark
        inLeft={inLeft}
        menuKey={ActiveMenuType.SETTINGS}
        iconType={IconType.GEAR}
        onSelect={handleSelectMenu}
        title={i18n.text("common.main.menu.settings.hint")}
      />
    </div>
  );
};

export default SettingsBar;
