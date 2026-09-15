import React, { ReactNode } from "react";
import styles from "./ContentLayout.less";
import classname from "classnames";
import { useAppSelector } from "reducers/store";
import { When } from "react-if";
import {
  LeftCenter,
  LeftJusitify,
  LeftRight,
  LeftLeft,
  RightCenter,
  RightJustify,
  RightRight,
  RightLeft,
} from "./components";

interface ContentLayoutProps {
  children: ReactNode;
}

// 内容布局
// NOTE: 之前通过 setRefresh(Math.random()) 强制 Splitter 树在窗口 resize / 最大化 / 恢复时
// 整体 remount，导致拉伸窗口时可以看到子组件重绘闪烁，且造成性能问题。
// 现改为使用稳定的 refreshKey，让 Splitter 自行根据容器尺寸变化响应，保持丝滑。
const ContentLayout = (props: ContentLayoutProps) => {
  const { children } = props;
  const frameState = useAppSelector((state) => state.frame);
  const layoutLeft = frameState.layoutLeft;
  // panel
  const layoutPanel = frameState.layoutPanel;
  const refreshKey = 0;

  return (
    <div className={classname(styles.container)}>
      <When condition={layoutLeft}>
        <When condition={layoutPanel === "center"}>
          <LeftCenter refreshKey={refreshKey}>{children}</LeftCenter>
        </When>
        <When condition={layoutPanel === "justify"}>
          <LeftJusitify refreshKey={refreshKey}>{children}</LeftJusitify>
        </When>
        <When condition={layoutPanel === "left"}>
          <LeftLeft refreshKey={refreshKey}>{children}</LeftLeft>
        </When>
        <When condition={layoutPanel === "right"}>
          <LeftRight refreshKey={refreshKey}>{children}</LeftRight>
        </When>
      </When>
      <When condition={!layoutLeft}>
        <When condition={layoutPanel === "center"}>
          <RightCenter refreshKey={refreshKey}>{children}</RightCenter>
        </When>
        <When condition={layoutPanel === "justify"}>
          <RightJustify refreshKey={refreshKey}>{children}</RightJustify>
        </When>
        <When condition={layoutPanel === "left"}>
          <RightLeft refreshKey={refreshKey}>{children}</RightLeft>
        </When>
        <When condition={layoutPanel === "right"}>
          <RightRight refreshKey={refreshKey}>{children}</RightRight>
        </When>
      </When>
    </div>
  );
};

export default ContentLayout;
