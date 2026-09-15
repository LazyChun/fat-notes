import React from "react";
import classNames from "classnames";
import styles from "./Image.less";
import { BlockFrame } from "../";

interface ImageProps {
  item: Block.Item;
  inConfig?: boolean;
}

// 图片卡片
const Image = (props: ImageProps) => {
  const { item, inConfig } = props;
  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}></div>
    </BlockFrame>
  );
};

export default Image;
