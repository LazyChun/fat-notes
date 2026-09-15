import React from "react";
import classNames from "classnames";
import styles from "./BlockMenuGroup.less";
import { BlockMenuItem } from "../";
import { useI18n } from "hooks";

interface BlockMenuGroupProps {
  menuItems: Block.BlockTypeItem[];
  category: string;
  containerWidth?: number;
}

// 组件菜单组
const BlockMenuGroup = (props: BlockMenuGroupProps) => {
  const { category, menuItems, containerWidth } = props;
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <div className={styles.category}>
        {i18n.text("block.add.selector." + category)}
      </div>
      <div
        className={classNames(styles.blocks, {
          [styles.blocksSmall]:
            containerWidth && containerWidth < 328 ? true : false,
        })}
      >
        {menuItems.map((item) => {
          return (
            <BlockMenuItem
              key={item.id}
              menuItem={item}
              containerWidth={containerWidth}
            />
          );
        })}
      </div>
    </div>
  );
};

export default BlockMenuGroup;
