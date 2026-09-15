import React, { useMemo } from "react";
import styles from "./MenusLevel.less";
import { MenuItem } from "../";
import { useSafeState } from "ahooks";
import classNames from "classnames";
import { isEmpty } from "lodash";
import { When } from "react-if";

interface MenusLevelProps {
  actionNodes: BlockAction.ActionTreeNode[];
  drillEventItem?: EventAction.EventItem;
}

const MenusLevel = (props: MenusLevelProps) => {
  const { actionNodes, drillEventItem } = props;
  const [hover, setHover] = useSafeState("");
  const childrenMenus = useMemo(() => {
    const hoverNode = actionNodes.find((item) => item.id === hover);
    return hoverNode?.children || [];
  }, [hover]);
  return (
    <div className={styles.container}>
      <div
        className={classNames(styles.wrap, {
          [styles.rightLine]: !isEmpty(childrenMenus),
        })}
      >
        <div className={styles.content}>
          {actionNodes.map((item) => {
            return (
              <MenuItem
                key={item.id}
                hoverValue={hover}
                onHover={setHover}
                item={item}
                drillEventItem={drillEventItem}
                hasChildren={!isEmpty(item.children)}
              />
            );
          })}
        </div>
      </div>
      <When condition={!isEmpty(childrenMenus)}>
        <MenusLevel actionNodes={childrenMenus} />
      </When>
    </div>
  );
};

export default MenusLevel;
