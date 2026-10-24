import React from "react";
import styles from "./Right.less";
import classnames from "classnames";
import {
  WinButtons,
  LayoutButtons,
  EventLinkLinesButton,
  PreviewModeButton,
  BigScreenButtons,
} from "./components";
interface RightProps {}
// 头部右侧按钮
const Right = (props: RightProps) => {
  return (
    <div className={classnames(styles.container)}>
      <PreviewModeButton />
      <EventLinkLinesButton />
      <LayoutButtons />
      <BigScreenButtons />
      <WinButtons />
    </div>
  );
};

export default Right;
