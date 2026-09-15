import React from "react";
import styles from "./Carousel.less";
import classNames from "classnames";
import { BlockFrame } from "../";

interface CarouselProps {
  item: Block.Item;
  inConfig?: boolean;
}

// 走马灯
const Carousel = (props: CarouselProps) => {
  const { item, inConfig } = props;
  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}></div>
    </BlockFrame>
  );
};

export default Carousel;
