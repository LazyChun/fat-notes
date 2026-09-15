import React from "react";
import classNames from "classnames";
import styles from "./Terminal.less";
import { BlockFrame } from "../";

interface TerminalProps {
  item: Block.Item;
  inConfig?: boolean;
}

// 终端控制
const Terminal = (props: TerminalProps) => {
  const { item, inConfig } = props;
  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}></div>
    </BlockFrame>
  );
};

export default Terminal;
