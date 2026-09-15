import React, { useMemo, useCallback, useRef, useState } from "react";
import { Dropdown, MenuProps } from "antd";
import { CheckOutlined } from "@ant-design/icons";
import styles from "./ActivityBarContextMenu.less";
import { useI18n } from "hooks";

interface ActivityBarContextMenuProps {
  title?: string;
  menuKey?: string;
  children: React.ReactNode;
  hiddenMenus: string[];
  onToggleMenu: (menuKey: string) => void;
  allMenus?: { key: string; label: string }[];
  className?: string;
}

const ActivityBarContextMenu: React.FC<ActivityBarContextMenuProps> = (
  props,
) => {
  const {
    title,
    menuKey,
    children,
    hiddenMenus,
    onToggleMenu,
    allMenus = [],
    className,
  } = props;
  const i18n = useI18n();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);

  const handleHideMenu = useCallback(() => {
    if (menuKey) {
      onToggleMenu(menuKey);
    }
  }, [menuKey, onToggleMenu]);

  const handleToggleMenuItem = useCallback(
    (key: string) => {
      onToggleMenu(key);
    },
    [onToggleMenu],
  );

  const menuItems: MenuProps["items"] = useMemo(() => {
    const items: NonNullable<MenuProps["items"]> = [];
    if (title && menuKey) {
      items.push({
        key: "hide",
        label: `${i18n.text("common.main.menu.hide")} '${title}'`,
        className: styles.hideItem,
        onClick: handleHideMenu,
      });
      items.push({
        type: "divider",
      });
    }

    allMenus.forEach((item) => {
      items.push({
        key: item.key,
        label: (
          <div className={styles.menuItem}>
            <CheckOutlined
              style={{
                visibility: hiddenMenus.includes(item.key)
                  ? "hidden"
                  : "visible",
              }}
              className={styles.checkIcon}
            />
            <span>{item.label}</span>
          </div>
        ),
        onClick: () => handleToggleMenuItem(item.key),
      });
    });
    return items;
  }, [
    title,
    menuKey,
    hiddenMenus,
    i18n,
    allMenus,
    handleHideMenu,
    handleToggleMenuItem,
  ]);
  return (
    <Dropdown
      trigger={["contextMenu"]}
      menu={{
        items: menuItems,
        onClick: () => {
          setOpen(false);
        },
      }}
      classNames={{ root: styles.dropdownRoot }}
      open={open}
      onOpenChange={setOpen}
      destroyOnHidden
    >
      <div ref={triggerRef} className={className}>
        {children}
      </div>
    </Dropdown>
  );
};

export default ActivityBarContextMenu;
