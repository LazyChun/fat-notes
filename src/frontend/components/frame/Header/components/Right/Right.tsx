import React from "react";
import styles from "./Right.less";
import classnames from "classnames";
import { WinButtons, LayoutButtons, EventLinkLinesButton } from "./components";
interface RightProps {}
// 头部右侧按钮
const Right = (props: RightProps) => {
  return (
    <div className={classnames(styles.container)}>
      <EventLinkLinesButton />
      <LayoutButtons />
      <WinButtons />
    </div>
  );
};

export default Right;
