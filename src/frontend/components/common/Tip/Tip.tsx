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

interface TipProps extends PopoverProps {
  text?: ReactNode;
  children: React.ReactNode;
  overlayClassName?: string;
  hideArrow?: boolean;
  noTipWhen?: boolean;
  // 类型
  type?: "tooltip" | "popover" | "system";
}

// 提升
const Tip = (props: TipProps) => {
  const { text, children, hideArrow, noTipWhen, type = "system" } = props;
  return (
    <Switch>
      <Case condition={type === "tooltip"}>
        <Tooltip
          arrow={!hideArrow}
          title={text}
          {...props}
          open={noTipWhen ? false : undefined}
        >
          <span> {children}</span>
        </Tooltip>
      </Case>
      <Case condition={type == "popover"}>
        <Popover
          content={text}
          {...props}
          open={noTipWhen ? false : undefined}
          showArrow={false}
          classNames={{
            root: classNames(props.overlayClassName, {
              [styles.noArrow]: hideArrow,
            }),
          }}
        >
          <span> {children}</span>
        </Popover>
      </Case>
      <Default>
        <Popover
          content={text}
          {...props}
          open={noTipWhen ? false : undefined}
          showArrow={false}
          classNames={{
            root: classNames(props.overlayClassName, styles.overlay, {
              [styles.noArrow]: hideArrow,
            }),
          }}
        >
          <span> {children}</span>
        </Popover>
      </Default>
    </Switch>
  );
};

export default Tip;
