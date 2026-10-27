import React from "react";
import classNames from "classnames";
import styles from "./BlockMenuGroup.less";
import { BlockMenuItem } from "../";
import { useI18n } from "hooks";
import { readAddBarCategoryName } from "@/utils/addBarLayout";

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
        {readAddBarCategoryName(category, (key) => i18n.text(key))}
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
