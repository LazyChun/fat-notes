import React, { useMemo } from "react";
import { useI18n } from "hooks";
import { MenuButton } from "./components";
import classname from "classnames";
import styles from "./Menu.less";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { Dropdown } from "antd";
import { onActiveHeaderMenu } from "reducers/frame/frameSlice";
import { onDoAction } from "reducers/frame/actionSlice";
import { describeUpdateMenu } from "reducers/frame/updateSlice";

interface MenuProps {
  menu: FrameState.Menu;
}

const Menu = (props: MenuProps) => {
  const { menu } = props;
  const i18n = useI18n();
  const activeHeaderMenuId = useAppSelector(
    (state) => state.frame.activeHeaderMenuId,
  );
  const dispatch = useAppDispatch();
  const appUpdate = useAppSelector((state) => state.appUpdate);
  const opened = useMemo(() => {
    return menu.id === activeHeaderMenuId;
  }, [activeHeaderMenuId]);

  const handleDoAction = (actionId: string, params?: object) => {
    dispatch(onDoAction({ actionId, params }));
  };

  // Get display name for menu item: prefer locale-specific name, fall back to i18n key
  const getMenuItemLabel = (menuItem: FrameState.MenuItem) => {
    return i18n.field(menuItem, "name") || i18n.text(menuItem.name);
  };

  return (
    <>
      <Dropdown
        trigger={["click"]}
        classNames={{ root: classname(styles.container) }}
        onOpenChange={(nextOpen) => {
          if (nextOpen) {
            dispatch(onActiveHeaderMenu(menu.id));
            return;
          }
          if (activeHeaderMenuId === menu.id) {
            dispatch(onActiveHeaderMenu(""));
          }
        }}
        menu={{
          items: menu.items?.map((menuItem, index) => {
            // name 可能为空（如注入的 divider），`undefined + index` 会变成 NaN 导致重复 key
            const itemKey = `${menuItem?.name || menuItem?.type || "item"}-${index}`;
            if (menuItem.type === "divider") {
              return { key: itemKey, type: "divider" };
            }
            const updateMenu =
              menuItem.action === "menu_const_checkUpdate"
                ? describeUpdateMenu(appUpdate)
                : null;
            return {
              key: itemKey,
              type: "item",
              disabled: updateMenu?.disabled,
              label: updateMenu
                ? i18n.text(updateMenu.labelKey)
                : getMenuItemLabel(menuItem),
              extra: updateMenu?.extra || menuItem.description,
              onClick: () => {
                if (updateMenu?.disabled) return;
                handleDoAction(menuItem.action, menuItem.params);
              },
            };
          }),
        }}
        open={opened}
        placement="bottomLeft"
      >
        <MenuButton menu={menu} opened={opened} />
      </Dropdown>
    </>
  );
};
export default Menu;
