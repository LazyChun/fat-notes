/*
 * Pie Chart
 */
import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./Pie.less";
import { BlockFrame } from "../";
import { BlockActions, ChartEmpty } from "components";
import { useQuery, useBlockAction, useUnit } from "hooks";
import { chart, basic } from "utils";
import AutoSizer from "react-virtualized-auto-sizer";
import { PieChart } from "./components";

interface PieProps {
  item: Block.Item;
  inConfig?: boolean;
}

const _Pie = (props: PieProps) => {
  const { item, inConfig } = props;
  const { actionState, onShowEChartActions } = useBlockAction({});
  const { convertUnitStr } = useUnit({ unitSplit: "" });
  const { loading, mergeFrames, empty } = useQuery({
    bConfig: item,
    timeToNum: true,
    loadImmediately: true,
  });

  const pieData = useMemo(() => {
    return chart.toPieData(mergeFrames || [], item);
  }, [item, mergeFrames]);

  const finalEmpty = empty || pieData.length === 0;

  return (
    <ChartEmpty loading={loading} empty={finalEmpty}>
      <AutoSizer disableWidth={false} disableHeight={false}>
        {({ width, height }) => (
          <PieChart
            item={item}
            data={pieData}
            width={width}
            height={height}
            inConfig={inConfig}
            convertUnitStr={convertUnitStr}
            showingActions={actionState.visible}
            onShowEChartActions={onShowEChartActions}
          />
        )}
      </AutoSizer>
    </ChartEmpty>
  );
};

// 饼图
const Pie = (props: PieProps) => {
  const { item, inConfig } = props;
  const chartId = useMemo(() => {
    return "pie_" + basic.uuid();
  }, []);
  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockActions bConfig={item} inConfig={inConfig} chartId={chartId}>
          <_Pie {...props} />
        </BlockActions>
      </div>
    </BlockFrame>
  );
};

export default Pie;
