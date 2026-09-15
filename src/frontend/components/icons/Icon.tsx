/*
 * @Author: zhangchun
 * @Date: 2026-09-15 12:05:51
 * @Last Modified by: zhangchun
 * @Last Modified time: 2026-09-15 12:13:20
 */
import React, { CSSProperties, useMemo } from "react";
import SVG from "react-inlinesvg";
import { IconType } from "enums";
import lightIcons from "./light";
import darkIcons from "./dark";
import styles from "./Icon.less";
import classNames from "classnames";

export interface IconProps {
  id?: string;
  type: IconType;
  size?: number;
  width?: number;
  height?: number;
  theme?: string;
  onClick?: (e: MouseEvent) => void;
  button?: boolean;
  className?: string;
  style?: CSSProperties;
  color?: string;
  disabled?: boolean;
  hoverBgColor?: string;
  buttonClass?: string;
  noStopPropagation?: boolean;
}

// 图标
const _Icon = (props: IconProps) => {
  const {
    type,
    width,
    height,
    size = 24,
    theme = "light",
    onClick,
    className,
    style,
    disabled,
    buttonClass,
    button,
    noStopPropagation,
    id,
    color: iColor,
  } = props;
  const iconSvg = useMemo(() => {
    if (theme !== "light") {
      return darkIcons[type];
    }
    return lightIcons[type];
  }, [theme, type]);
  const w = width || size;
  const h = height || size;
  const color = iColor || style?.color;
  return (
    <SVG
      id={id}
      onClick={(e) => {
        if (button && !noStopPropagation) {
          e.stopPropagation();
        }
        // @ts-ignore
        !disabled && onClick?.(e);
      }}
      src={iconSvg}
      width={w}
      height={h}
      style={{ ...style, ...{ "--icon-color": color } }}
      className={classNames(className, { [styles.iconColor]: color })}
      onError={(error) => console.error(error)}
    />
  );
};

const Icon = (props: IconProps) => {
  const {
    button,
    onClick,
    disabled,
    hoverBgColor,
    buttonClass,
    id,
    color: iColor,
    style,
  } = props;
  const color = iColor || style?.color;
  if (button) {
    return (
      <div
        id={id}
        // @ts-ignore
        onClick={(e) => !disabled && onClick?.(e)}
        className={classNames(styles.button, buttonClass, {
          [styles.disabled]: disabled,
          [styles.iconColor]: color,
        })}
        style={
          {
            "--hover-bg-color": hoverBgColor,
            "--icon-color": color,
          } as React.CSSProperties
        }
      >
        <_Icon {...props}></_Icon>
      </div>
    );
  }
  return <_Icon {...props}></_Icon>;
};

export default Icon;
