import React, { useEffect, useRef } from "react";
import classNames from "classnames";
import styles from "./BlockMenuItem.less";
import { Icon } from "components";
import { board } from "utils";
import { When } from "react-if";
import { GridStack } from "gridstack";
import { usePaletteBlockClick } from "../../../../usePaletteBlockClick";

interface BlockMenuItemProps {
  menuItem: Block.BlockTypeItem;
  containerWidth?: number;
}

// 组件菜单单项
const BlockMenuItem = (props: BlockMenuItemProps) => {
  const { menuItem, containerWidth } = props;
  const ref = useRef<HTMLDivElement>(null);
  const paletteClick = usePaletteBlockClick({
    type: menuItem.type,
    subType: menuItem.id,
    name: menuItem.name,
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // 设置gridstackNode，携带组件类型信息供dropped事件使用
    // 注意：不要使用_前缀，GridStack的cleanupNode会删除所有_前缀的属性
    (el as any).gridstackNode = {
      w: board.getBlockW(menuItem.type),
      h: board.getBlockH(menuItem.type),
      blockType: menuItem.type,
      blockSubType: menuItem.id,
      blockName: menuItem.name,
    };
    // 注册到GridStack的拖拽系统
    GridStack.setupDragIn([el], {
      helper: "clone",
      appendTo: "body",
    });
  }, [menuItem.type, menuItem.id, menuItem.name]);

  return (
    <div
      ref={ref}
      className={classNames(styles.container, "block-menu-item")}
      onPointerDown={paletteClick.onPointerDown}
      onPointerMove={paletteClick.onPointerMove}
      onPointerUp={paletteClick.onPointerUp}
      {...({
        "gs-w": board.getBlockW(menuItem.type),
        "gs-h": board.getBlockH(menuItem.type),
        "gs-x": 0,
        "gs-y": 0,
      } as any)}
    >
      <div
        className={classNames(styles.cardImg, {
          [styles.cardImg_small]:
            containerWidth && containerWidth < 328 ? true : false,
        })}
      >
        <div className={classNames(styles.img)}>
          <When condition={!!menuItem?.iconUrl}>
            <img
              src={menuItem.iconUrl}
              alt={menuItem.name}
              style={{ width: 48, height: 48, objectFit: "contain" }}
            />
          </When>
          <When condition={!menuItem?.iconUrl && !!menuItem?.iconType}>
            <Icon type={menuItem.iconType} size={48} />
          </When>
        </div>
      </div>
      <div className={styles.title}>{menuItem.name}</div>
    </div>
  );
};

export default BlockMenuItem;
