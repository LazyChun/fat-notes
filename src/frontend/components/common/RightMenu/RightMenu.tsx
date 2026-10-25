import React, { useMemo } from "react";
import { Dropdown, DropDownProps } from "antd";
import classNames from "classnames";
import styles from "./RightMenu.less";
import { menu } from "utils";

interface RightMenuProps extends DropDownProps {
  items: UI.RightMenuItem[];
}

// 右键菜单
const RightMenu = (props: RightMenuProps) => {
  const { items, trigger = ["contextMenu"], ...rest } = props;
  const menuItems = useMemo(() => {
    return menu.rightMenuItemToMenuItem(items);
  }, [$.toKey(items)]);
  return (
    <Dropdown
      menu={{ items: menuItems }}
      {...rest}
      classNames={{ root: classNames(styles.overlay) }}
      trigger={trigger}
    />
  );
};

export default RightMenu;
