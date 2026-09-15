import React from "react";
import styles from "../../MyFuncCard.less";
import { Icon } from "components";
import { IconType } from "enums";

interface MyFuncCardIconProps {
  item: ExtensionState.MyFuncItem;
}

const MyFuncCardIcon: React.FC<MyFuncCardIconProps> = ({ item }) => {
  const name = (item.funcName || item.funcId || "").trim();

  const renderContent = () => {
    if (item.icon) {
      return <Icon type={item.icon as IconType} size={24} />;
    }
    if (name) {
      return <span className={styles.textIcon}>{name.charAt(0).toUpperCase()}</span>;
    }
    return <Icon type={IconType.CODE} size={24} />;
  };

  return <div className={styles.cardIcon}>{renderContent()}</div>;
};

export default MyFuncCardIcon;
