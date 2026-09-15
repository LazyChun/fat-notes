/*
 * CandlestickChart - ECharts K线图绘制
 */
import React, { useMemo } from "react";
import { FatEChart } from "components";
import { EChartsOption } from "echarts-for-react";
import { useI18n } from "hooks";
import dayjs from "dayjs";
import { time } from "utils";

interface CandlestickChartProps {
  item: Block.Item;
  data: Draw.CandlestickData;
  width: number;
  height: number;
  inConfig?: boolean;
  convertUnitStr: (
    value: number,
    unitId: string,
    options?: Unit.ConvertOptions,
  ) => string;
  showingActions?: boolean;
  onShowEChartActions?: UI.ShowEChartActionsFunc;
}

const CandlestickChart = (props: CandlestickChartProps) => {
  const {
    item,
    data,
    width,
    height,
    convertUnitStr,
    showingActions,
    onShowEChartActions,
  } = props;
  const i18n = useI18n();
  const candlestick = item.options?.candlestick;
  const toolTipConf = item.commonOptions?.tooltip;
  const chartDisplay = item.commonOptions?.chartDisplay;

  const xLabels = useMemo(() => {
    return (data.timeValues || []).map((t) => {
      const num = typeof t === "number" ? t : Number(t);
      if (Number.isFinite(num)) {
        return dayjs(num).format(time.TIME_FORMAT);
      }
      return String(t);
    });
  }, [data.timeValues]);

  const formatValue = (value: number | null | undefined) => {
    if (value === null || value === undefined || Number.isNaN(value)) {
      return "-";
    }
    return convertUnitStr(Number(value), data.unit || "", {
      precision: data.precision,
    });
  };

  const option: EChartsOption = useMemo(() => {
    const upColor = candlestick?.upColor || "#ec0000";
    const upBorder = candlestick?.upBorderColor || upColor;
    const downColor = candlestick?.downColor || "#00da3c";
    const downBorder = candlestick?.downBorderColor || downColor;
    const showDataZoom = candlestick?.showDataZoom !== false;
    const showLine = candlestick?.showLine !== false;
    const lineColor = candlestick?.lineColor || "#1677ff";

    const grid: EChartsOption["grid"] = {
      left: 8,
      right: 16,
      top: 24,
      bottom: showDataZoom ? 56 : 32,
      containLabel: true,
    };

    const dataZoom: EChartsOption["dataZoom"] = [
      { type: "inside", start: 0, end: 100, disabled: !showDataZoom },
      {
        type: "slider",
        start: 0,
        end: 100,
        height: 20,
        bottom: 12,
        show: showDataZoom,
      },
    ];

    // 连线数据：以收盘值为连接点；为了避免 ECharts 默认merge导致旧线残留，始终输出该series，关闭时置空数据
    const closeValues = showLine
      ? (data.candles || []).map((c) => {
          const close = c?.[1];
          return close === null || close === undefined ? null : Number(close);
        })
      : [];

    const candleSeries = {
      type: "candlestick" as const,
      name: i18n.text("block.name.candlestick"),
      data: data.candles,
      itemStyle: {
        color: upColor,
        color0: downColor,
        borderColor: upBorder,
        borderColor0: downBorder,
      },
    };

    const lineSeries = {
      type: "line" as const,
      name: data.closeMetricName || i18n.text("block.candlestick.field.close"),
      data: closeValues,
      smooth: false,
      symbol: "circle",
      symbolSize: 4,
      showSymbol: false,
      lineStyle: { color: lineColor, width: 1.5 },
      itemStyle: { color: lineColor },
      connectNulls: true,
      z: 3,
    };

    // 自定义连线（MA等叠加线）
    const customLinesSeries = (candlestick?.customLines || []).map((cl) => {
      const lineData =
        cl.show !== false && cl.queryId && data.queryValues?.[cl.queryId]
          ? data.queryValues[cl.queryId]
          : [];
      return {
        type: "line" as const,
        name: cl.name || cl.id,
        data: lineData,
        smooth: false,
        symbol: "none",
        showSymbol: false,
        lineStyle: { color: cl.color || "#faad14", width: cl.width ?? 1.5 },
        itemStyle: { color: cl.color || "#faad14" },
        connectNulls: true,
        z: 4,
      };
    });

    return {
      grid,
      xAxis: {
        type: "category",
        data: xLabels,
        scale: true,
        boundaryGap: true,
        axisLine: { onZero: false },
        splitLine: { show: false },
      },
      yAxis: {
        scale: true,
        splitArea: { show: false },
        axisLabel: {
          formatter: (val: number) => formatValue(val),
        },
      },
      dataZoom,
      series: [candleSeries, lineSeries, ...customLinesSeries],
    } as EChartsOption;
  }, [i18n.locale, candlestick, data, xLabels, item.commonOptions]);

  const tooltipTitle = (params: {
    name?: string;
    data?: [number, ...Draw.CandlestickValue] | Draw.CandlestickValue;
  }) => {
    return params?.name || "";
  };

  const tooltipForamt = (params: {
    data?: [number, ...Draw.CandlestickValue] | Draw.CandlestickValue;
    color?: string;
  }) => {
    // ECharts candlestick data passed back typically as [index, open, close, low, high]
    const raw = params?.data || [];
    const arr = raw as unknown as (number | null)[];
    // 支持两种形态: [open,close,low,high] 或 [idx,open,close,low,high]
    const [open, close, low, high] =
      arr.length >= 5
        ? [arr[1], arr[2], arr[3], arr[4]]
        : [arr[0], arr[1], arr[2], arr[3]];
    const color = params?.color;
    return [
      {
        name: data.openMetricName || i18n.text("block.candlestick.field.open"),
        value: formatValue(open),
        color,
      },
      {
        name:
          data.closeMetricName || i18n.text("block.candlestick.field.close"),
        value: formatValue(close),
        color,
      },
      {
        name: data.lowMetricName || i18n.text("block.candlestick.field.low"),
        value: formatValue(low),
        color,
      },
      {
        name: data.highMetricName || i18n.text("block.candlestick.field.high"),
        value: formatValue(high),
        color,
      },
    ];
  };

  return (
    <FatEChart
      option={option}
      style={{ width, height }}
      refreshDeps={[chartDisplay, width, height]}
      tooltipConf={toolTipConf}
      tooltipTitle={tooltipTitle}
      tooltipForamt={tooltipForamt}
      showingActions={showingActions}
      onEvents={{
        click: (params: {
          data: Draw.CandlestickValue;
          event: UI.EChartEvent;
        }) => {
          const { event } = params;
          event?.event?.stopPropagation?.();
          event?.event?.preventDefault?.();
          const serieData: Query.DataSerie = {
            id: item.id,
            queryId: candlestick?.closeQueryId || "",
            queryRefId: "",
            name: i18n.text("block.name.candlestick"),
            unit: data.unit,
            precision: data.precision,
          };
          onShowEChartActions?.(serieData, event, params?.data?.[1]);
        },
      }}
    />
  );
};

export default CandlestickChart;
