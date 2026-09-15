import React from "react";
import classNames from "classnames";
import { CSSProperties, MouseEventHandler, useMemo } from "react";
import { Else, If, Then } from "react-if";
import styles from "./DashLine.less";

export interface DashLineProps {
  /** 水平还是垂直方向 @default horizontal */
  direction?: "horizontal" | "vertical";
  /** 间距 @default 3 */
  space?: number;
  /**  破折号高度 @default 1 */
  dotHeight?: number;
  /**  破折号宽度 @default 2 */
  dotWidth?: number;
  /**虚线宽度*/
  width?: string;
  /**  虚线高度*/
  height?: string;
  /** 虚线颜色 #d3d8df */
  color?: string;
  /** id标志 */
  id?: string;
  /** 类名 */
  className?: string;
  /** 样式 */
  style?: CSSProperties;
  /** 鼠标hover */
  onMouseEnter?: MouseEventHandler;
  /** 鼠标hover离开 */
  onMouseLeave?: MouseEventHandler;
  /** 点击事件 */
  onClick?: (e: React.MouseEvent<HTMLDivElement, MouseEvent>) => void;
}

// 虚线组件
const DashLine: React.FC<DashLineProps> = (props) => {
  const {
    direction = "horizontal",
    color = "#d3d8df",
    dotWidth = 2,
    dotHeight = 1,
    space = 3,
  } = props;

  // 水平方向 背景图宽度
  const imgWidth = useMemo(() => {
    const res = Number((Number(dotWidth) + Number(space)).toFixed(1));
    return res || 1;
  }, [dotWidth, space]);

  // 垂直方向 背景图高度
  const imgHeight = useMemo(() => {
    const res = Number((Number(dotHeight) + Number(space)).toFixed(1));
    return res || 1;
  }, [dotHeight, space]);

  return (
    <div
      id={props.id}
      onClick={(e) => props.onClick && props.onClick(e)}
      onMouseEnter={(e) => props.onMouseEnter && props.onMouseEnter(e)}
      onMouseLeave={(e) => props.onMouseLeave && props.onMouseLeave(e)}
      style={{
        ...props.style,
        width: `${props.width}`,
        height: `${props.height}`,
      }}
      className={classNames(
        direction == "horizontal" ? styles.container : styles.containerVertical,
        props.width ? styles.container_width : "",
        props.height ? styles.container_height : "",
        props.className,
      )}
    >
      <If condition={direction == "horizontal"}>
        <Then>
          <div
            style={{
              height: `${Number(dotHeight)}px`,
              flex: 1,
              backgroundImage: `linear-gradient(90deg,
                    ${color} 0%,
                    ${color} ${((Number(dotWidth) * 100) / imgWidth).toFixed(
                      1,
                    )}%,
                    transparent ${((Number(dotWidth) * 100) / imgWidth).toFixed(
                      1,
                    )}%,
                    transparent 100%`,
              backgroundSize: `${imgWidth}px ${Number(dotHeight)}px`,
              backgroundRepeat: `repeat-x`,
            }}
          ></div>
        </Then>
        <Else>
          <div
            style={{
              width: `${Number(dotWidth)}px`,
              height: "100%",
              flex: 1,
              backgroundImage: `linear-gradient(to bottom,
                    ${color} 0%,
                    ${color} ${((Number(dotHeight) * 100) / imgHeight).toFixed(
                      1,
                    )}%,
                    transparent ${(
                      (Number(dotHeight) * 100) /
                      imgHeight
                    ).toFixed(1)}%,
                    transparent 100%`,
              backgroundSize: `${Number(dotWidth)}px ${imgHeight}px`,
              backgroundRepeat: `repeat-y`,
            }}
          ></div>
        </Else>
      </If>
    </div>
  );
};

export default DashLine;
