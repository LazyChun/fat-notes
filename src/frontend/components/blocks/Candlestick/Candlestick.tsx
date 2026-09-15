/*
 * @Author: zhangchun
 * @Date: 2026-09-15 22:58:47
 * @Last Modified by:   zhangchun
 * @Last Modified time: 2026-09-15 22:58:47
 */
/*
 * Candlestick widget (K线图)
 */
import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./Candlestick.less";
import { BlockFrame } from "../";
import { BlockActions, ChartEmpty } from "components";
import { useQuery, useBlockAction, useUnit } from "hooks";
import { chart, id } from "utils";
import AutoSizer from "react-virtualized-auto-sizer";
import { CandlestickChart } from "./components";

interface CandlestickProps {
  item: Block.Item;
  inConfig?: boolean;
}

const _Candlestick = (props: CandlestickProps) => {
  const { item, inConfig } = props;
  const { actionState, onShowEChartActions } = useBlockAction({});
  const { convertUnitStr } = useUnit({ unitSplit: "" });
  const { loading, mergeFrames, empty } = useQuery({
    bConfig: item,
    timeToNum: true,
    loadImmediately: true,
  });

  const candleData = useMemo(() => {
    return chart.toCandlestickData(mergeFrames || [], item);
  }, [item, mergeFrames]);

  // 若缺少必要的查询映射配置，空态处理
  const missingMapping = useMemo(() => {
    const c = item.options?.candlestick;
    return !(
      c?.openQueryId &&
      c?.closeQueryId &&
      c?.lowQueryId &&
      c?.highQueryId
    );
  }, [item.options?.candlestick]);

  const finalEmpty =
    empty || missingMapping || candleData.timeValues.length === 0;

  return (
    <ChartEmpty loading={loading} empty={finalEmpty}>
      <AutoSizer disableWidth={false} disableHeight={false}>
        {({ width, height }) => (
          <CandlestickChart
            item={item}
            data={candleData}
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

// K线图
const Candlestick = (props: CandlestickProps) => {
  const { item, inConfig } = props;
  const chartId = useMemo(() => {
    return "candlestick_" + id.uuid();
  }, []);
  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockActions bConfig={item} inConfig={inConfig} chartId={chartId}>
          <_Candlestick {...props} />
        </BlockActions>
      </div>
    </BlockFrame>
  );
};

export default Candlestick;
