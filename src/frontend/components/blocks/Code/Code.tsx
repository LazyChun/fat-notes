import React from "react";
import styles from "./Code.less";
import classNames from "classnames";
import { BlockFrame } from "../";

interface CodeProps {
  item: Block.Item;
  inConfig?: boolean;
}

// 代码编辑卡片
const Code = (props: CodeProps) => {
  const { item, inConfig } = props;
  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}></div>
    </BlockFrame>
  );
};

export default Code;
