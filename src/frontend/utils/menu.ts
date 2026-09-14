/*
 * @Author: lazychun
 * @Date: 2026-09-14 21:22:28
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 21:22:28
 */
import { MenuProps } from "antd";

const rightMenuItemToMenuItem = (items: UI.RightMenuItem[]) => {
  let newItems: MenuProps["items"] = [];
  items.forEach((item) => {
    newItems.push({
      key: item.id,
      disabled: item.disabled,
      label: item.title,
      extra: item.shortcutKey,
      icon: item.icon,
      children: item.children
        ? rightMenuItemToMenuItem(item.children)
        : undefined,
      onClick: (info) => {
        info.domEvent.preventDefault();
        info.domEvent.stopPropagation();
        item?.onClick(item.id);
      },
    });
    if (item.bottomLine) {
      newItems.push({ type: "divider" });
    }
  });
  return newItems;
};

export default { rightMenuItemToMenuItem };
