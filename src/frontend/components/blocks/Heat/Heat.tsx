import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./Heat.less";
import { BlockFrame } from "../";
import { BlockActions } from "components";
import { BasicHeat, CalendarHeat } from "./components";
import { When } from "react-if";

interface HeatProps {
  item: Block.Item;
  inConfig?: boolean;
}

// 热力图卡片
const Heat = (props: HeatProps) => {
  const { item, inConfig } = props;
  const heat = item.options?.heat;
  const chartId = useMemo(() => {
    return "heat_" + Math.random().toString();
  }, []);
  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockActions bConfig={item} inConfig={inConfig} chartId={chartId}>
          <When condition={heat?.graphType === "basic"}>
            <BasicHeat item={item} inConfig={inConfig} />
          </When>
          <When condition={heat?.graphType === "calendar"}>
            <CalendarHeat item={item} inConfig={inConfig} />
          </When>
        </BlockActions>
      </div>
    </BlockFrame>
  );
};

export default Heat;
