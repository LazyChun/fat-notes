/*
 * @Author: lazychun
 * @Date: 2026-09-15 11:56:53
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 11:56:53
 */
import React, { ReactNode } from "react";
import classNames from "classnames";
import styles from "./Tip.less";
import { Popover, PopoverProps, Tooltip } from "antd";
import { Switch, Case, Default } from "react-if";

interface TipProps extends Omit<PopoverProps, "showArrow"> {
  text?: ReactNode;
  children: React.ReactNode;
  overlayClassName?: string;
  hideArrow?: boolean;
  noTipWhen?: boolean;
  /** @deprecated 使用 arrow / hideArrow */
  showArrow?: boolean;
  // 类型
  type?: "tooltip" | "popover" | "system";
}

// 提升（需 forwardRef：作为 Popover/Dropdown 子节点时 Trigger 会挂 ref）
const Tip = React.forwardRef<HTMLSpanElement, TipProps>((props, ref) => {
  const {
    text,
    children,
    hideArrow,
    noTipWhen,
    type = "system",
    overlayClassName,
    showArrow: _showArrow,
    ...restProps
  } = props;
  return (
    <Switch>
      <Case condition={type === "tooltip"}>
        <Tooltip
          {...restProps}
          arrow={!hideArrow}
          title={text}
          open={noTipWhen ? false : undefined}
        >
          <span ref={ref}>{children}</span>
        </Tooltip>
      </Case>
      <Case condition={type == "popover"}>
        <Popover
          {...restProps}
          content={text}
          open={noTipWhen ? false : undefined}
          arrow={false}
          classNames={{
            root: classNames(overlayClassName, {
              [styles.noArrow]: hideArrow,
            }),
          }}
        >
          <span ref={ref}>{children}</span>
        </Popover>
      </Case>
      <Default>
        <Popover
          {...restProps}
          content={text}
          open={noTipWhen ? false : undefined}
          arrow={false}
          classNames={{
            root: classNames(overlayClassName, styles.overlay, {
              [styles.noArrow]: hideArrow,
            }),
          }}
        >
          <span ref={ref}>{children}</span>
        </Popover>
      </Default>
    </Switch>
  );
});

Tip.displayName = "Tip";

export default Tip;
