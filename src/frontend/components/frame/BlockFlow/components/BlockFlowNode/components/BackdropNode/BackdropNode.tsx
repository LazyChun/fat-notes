import React from "react";
import classNames from "classnames";
import { useBoxFrameStyle } from "hooks";
import { color as colorUtils } from "utils";
import styles from "./BackdropNode.less";

interface BackdropNodeProps {
  node: LogicFlow.BackdropNode;
}

const BackdropNode: React.FC<BackdropNodeProps> = (props) => {
  const { node } = props;
  const { bShadow, borderColorWidth, borderRadius, paddingStyle } =
    useBoxFrameStyle({
      boxStyleConf: {
        boxShadow: node.shadow,
        showShadow: node.showShadow,
        radius: node.radius || {},
        border: node.border || [],
        padding: node.padding || {},
      },
      defaultPadding: [12, 12, 12, 12],
    });

  const bgImage = node.bgImage;
  const bgColor = colorUtils.withAlpha(
    node.bgColor || "#F5F7FA",
    node.bgOpacity ?? 100,
  );

  return (
    <div
      className={classNames(styles.container)}
      style={{
        background: bgImage ? `url(${bgImage}) center/cover no-repeat` : bgColor,
        ...borderColorWidth,
        ...borderRadius,
        ...paddingStyle,
        boxShadow: bShadow,
      }}
    >
      {/* 背景板为纯装饰节点，不渲染子内容 */}
    </div>
  );
};

export default BackdropNode;
