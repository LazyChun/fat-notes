import React from "react";
import styles from "./ActivityBar.less";
import classnames from "classnames";
import { MenusBar, SettingsBar } from "./components";
import { useAppSelector } from "reducers/store";

interface ActivityBarProps {
  // 是否是放在左边的activityBar
  leftPosition?: boolean;
}

const ActivityBar = (props: ActivityBarProps) => {
  const { leftPosition } = props;
  const { layoutShowActivityBar, layoutLeft } = useAppSelector(
    (state) => state.frame,
  );

  if (leftPosition !== layoutLeft || !layoutShowActivityBar) {
    return null;
  }

  return (
    <div className={classnames(styles.container)}>
      <MenusBar inLeft={leftPosition} />
      <SettingsBar inLeft={leftPosition} />
    </div>
  );
};

export default ActivityBar;
