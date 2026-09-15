import React from "react";
import styles from "./Scene.less";
import classNames from "classnames";
import { BlockFrame } from "../";

interface SceneProps {
  item: Block.Item;
  inConfig?: boolean;
}

// 场景组件
const Scene = (props: SceneProps) => {
  const { item, inConfig } = props;
  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}></div>
    </BlockFrame>
  );
};

export default Scene;
