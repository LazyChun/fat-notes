/*
 * 折线图卡片
 */
import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./Line.less";
import { BlockFrame } from "../";
import { BlockActions, ChartEmpty } from "components";
import { useQuery, useBlockAction, useUnit } from "hooks";
import { chart, basic } from "utils";
import AutoSizer from "react-virtualized-auto-sizer";
import { LineChart } from "./components";

interface LineProps {
  item: Block.Item;
  inConfig?: boolean;
}

const _Line = (props: LineProps) => {
  const { item, inConfig } = props;
  const { actionState, onShowEChartActions } = useBlockAction({});
  const { convertUnitStr } = useUnit({ unitSplit: "" });
  const { loading, mergeFrames, empty } = useQuery({
    bConfig: item,
    timeToNum: true,
    loadImmediately: true,
  });

  const lineData = useMemo(() => {
    return chart.toLineData(mergeFrames || [], item);
  }, [item, mergeFrames]);

  const finalEmpty = empty || lineData.series.length === 0;

  return (
    <ChartEmpty loading={loading} empty={finalEmpty}>
      <AutoSizer disableWidth={false} disableHeight={false}>
        {({ width, height }) => (
          <LineChart
            item={item}
            data={lineData}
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

// 折线图
const Line = (props: LineProps) => {
  const { item, inConfig } = props;
  const chartId = useMemo(() => {
    return "line_" + basic.uuid();
  }, []);
  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockActions bConfig={item} inConfig={inConfig} chartId={chartId}>
          <_Line {...props} />
        </BlockActions>
      </div>
    </BlockFrame>
  );
};

export default Line;
