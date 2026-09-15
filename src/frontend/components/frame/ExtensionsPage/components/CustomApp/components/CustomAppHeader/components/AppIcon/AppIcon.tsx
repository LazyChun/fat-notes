import React from "react";
import styles from "./AppIcon.less";

interface AppIconProps {
  iconNode: React.ReactNode | null;
  fallbackText: string;
}

const AppIcon: React.FC<AppIconProps> = (props) => {
  const { iconNode, fallbackText } = props;
  return (
    <div className={styles.appIcon}>
      {iconNode ? iconNode : <span>{fallbackText}</span>}
    </div>
  );
};

export default AppIcon;
