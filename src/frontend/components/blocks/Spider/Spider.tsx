import React from "react";
import styles from "./Spider.less";
import { BlockFrame } from "../";
import { ChartEmpty } from "components";
import classNames from "classnames";

interface SpiderProps {
  item: Block.Item;
  inConfig?: boolean;
}

const Spider = (props: SpiderProps) => {
  const { item, inConfig } = props;
  const spiderConf = item.options?.spider;

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <ChartEmpty empty={false} loading={false}>
          <div className={styles.content}></div>
        </ChartEmpty>
      </div>
    </BlockFrame>
  );
};

export default Spider;
