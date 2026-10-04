/*
 * LineChart - ECharts 折线图绘制
 */
import React, { useEffect, useMemo, useRef } from "react";
import { FatEChart } from "components";
import { EChartsInstance, EChartsOption } from "echarts-for-react";
import { useI18n } from "hooks";
import dayjs from "dayjs";
import { chart, color, time } from "utils";

interface LineChartProps {
  item: Block.Item;
  data: Draw.LineData;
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

// tooltip回调参数（axis触发时为数组）
interface TooltipSerieParam {
  seriesId?: string;
  seriesName?: string;
  name?: string;
  axisValue?: number | string;
  value?: number | string | (number | string | null)[];
  color?: string;
}

// 时间轴数据点为 [时间戳, 数值]，类目轴为数值本身
const pointValue = (value: TooltipSerieParam["value"]) => {
  if (Array.isArray(value)) {
    return value[1];
  }
  return value;
};

// 折线默认只有约 2px 宽，点不中线条时 ECharts 不会抛出系列点击
const LINE_HIT_PX = 24;

interface LineClickParams {
  seriesIndex?: number;
  seriesId?: string;
  seriesName?: string;
  dataIndex?: number;
  event?: UI.EChartEvent;
}

interface LineHit {
  seriesIndex: number;
  dataIndex: number;
}

const axisNumber = (value: string | number | undefined) => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (value == null || value === "") {
    return undefined;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
};

// 把鼠标所在的 x 轴坐标对齐到最近的数据点
const nearestDataIndex = (
  timeValues: (string | number)[],
  xValue: string | number,
  isTime: boolean,
) => {
  if (!timeValues.length) {
    return -1;
  }
  if (!isTime) {
    if (typeof xValue === "number" && Number.isFinite(xValue)) {
      return Math.min(timeValues.length - 1, Math.max(0, Math.round(xValue)));
    }
    return timeValues.findIndex((item) => String(item) === String(xValue));
  }
  const x = axisNumber(xValue);
  if (x == null) {
    return -1;
  }
  let best = 0;
  let bestDist = Infinity;
  timeValues.forEach((item, index) => {
    const num = axisNumber(item);
    if (num == null) {
      return;
    }
    const dist = Math.abs(num - x);
    if (dist < bestDist) {
      bestDist = dist;
      best = index;
    }
  });
  return best;
};

const distToSegment = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  px: number,
  py: number,
) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) {
    return Math.hypot(px - x1, py - y1);
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
};

const serieGraphType = (item: Block.Item, serie: Draw.LineSerie) => {
  const lineConf = item.options?.line;
  const queryGraph = (lineConf?.queryGraphs || []).find(
    (graph) => graph.queryId === serie.queryId,
  );
  return queryGraph?.graphType || lineConf?.graphType || "line";
};

const toPixel = (
  chart: EChartsInstance,
  seriesIndex: number,
  value: number[],
): [number, number] | undefined => {
  try {
    const pixel = chart.convertToPixel({ seriesIndex }, value);
    if (!Array.isArray(pixel) || pixel.length < 2) {
      return undefined;
    }
    const x = Number(pixel[0]);
    const y = Number(pixel[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return undefined;
    }
    return [x, y];
  } catch {
    return undefined;
  }
};

// 在绘图区内找离鼠标最近的折线/散点。柱状由图形自身的点击处理
const hitLinePoint = (
  chart: EChartsInstance,
  item: Block.Item,
  data: Draw.LineData,
  offsetX: number,
  offsetY: number,
): LineHit | undefined => {
  try {
    if (!chart.containPixel({ gridIndex: 0 }, [offsetX, offsetY])) {
      return undefined;
    }
  } catch {
    return undefined;
  }
  const xs = (data.timeValues || []).map((itemValue) => axisNumber(itemValue));
  let best: LineHit | undefined;
  let bestDist = Infinity;
  data.series.forEach((serie, seriesIndex) => {
    const graphType = serieGraphType(item, serie);
    if (graphType === "bar") {
      return;
    }
    const values = serie.values || [];
    let prev: { index: number; x: number; y: number } | undefined;
    values.forEach((value, dataIndex) => {
      if (value == null || !Number.isFinite(value)) {
        prev = undefined;
        return;
      }
      const xData = data.isTime ? xs[dataIndex] : dataIndex;
      if (xData == null || !Number.isFinite(xData)) {
        prev = undefined;
        return;
      }
      const pixel = toPixel(chart, seriesIndex, [xData, value]);
      if (!pixel) {
        prev = undefined;
        return;
      }
      const pointDist = Math.hypot(pixel[0] - offsetX, pixel[1] - offsetY);
      let dist = pointDist;
      let index = dataIndex;
      if (prev && graphType !== "dot") {
        const segDist = distToSegment(
          prev.x,
          prev.y,
          pixel[0],
          pixel[1],
          offsetX,
          offsetY,
        );
        if (segDist < dist) {
          dist = segDist;
          const prevDist = Math.hypot(prev.x - offsetX, prev.y - offsetY);
          index = prevDist <= pointDist ? prev.index : dataIndex;
        }
      }
      if (dist < bestDist) {
        bestDist = dist;
        best = { seriesIndex, dataIndex: index };
      }
      prev =
        graphType === "dot"
          ? undefined
          : { index: dataIndex, x: pixel[0], y: pixel[1] };
    });
  });
  if (!best || bestDist > LINE_HIT_PX) {
    return undefined;
  }
  return best;
};

// 取时间列的最小/最大毫秒，作为刻度格式的跨度
const timeExtent = (timeValues: (string | number)[]) => {
  const nums = timeValues
    .map((t) => (typeof t === "number" ? t : Number(t)))
    .filter((n) => Number.isFinite(n));
  if (!nums.length) {
    return undefined;
  }
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  return {
    startTime: dayjs(min).format(time.TIME_FORMAT),
    endTime: dayjs(max > min ? max : min + 1000).format(time.TIME_FORMAT),
  };
};

const LineChart = (props: LineChartProps) => {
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
  const lineConf = item.options?.line;
  const toolTipConf = item.commonOptions?.tooltip;
  const legendConf = item.commonOptions?.legend;

  // 无时间列时 x 轴为行序号；有时间列时改走时间轴，这里的标签不再使用
  const xLabels = useMemo(() => {
    return (data.timeValues || []).map((t) => {
      if (!data.isTime) {
        return String(t);
      }
      const num = typeof t === "number" ? t : Number(t);
      if (Number.isFinite(num)) {
        return dayjs(num).format(time.TIME_FORMAT);
      }
      return String(t);
    });
  }, [data.timeValues, data.isTime]);

  // 图例展示由公共图例配置的位置决定（none为隐藏），默认位于下方
  const showLegend = legendConf?.position !== "none";
  const legendPosition = legendConf?.position || "bottom";
  const legendAtBottom = ["bottom", "bottomLeft", "bottomRight"].includes(
    legendPosition,
  );

  // 按折线自身单位/精度格式化
  const formatSerieValue = (
    serie: Draw.LineSerie | undefined,
    value: number,
  ) => {
    if (!Number.isFinite(value)) {
      return "-";
    }
    return convertUnitStr(value, serie?.unit || "", {
      precision: serie?.precision,
      valueConversion: serie?.valueConversion,
      enUnit: serie?.enUnit,
      autoCarryOverOfUnits: serie?.autoCarryOverOfUnits,
    });
  };

  // y轴按共用单位格式化
  const formatAxisValue = (value: number | null | undefined) => {
    if (value === null || value === undefined || Number.isNaN(Number(value))) {
      return "-";
    }
    return convertUnitStr(Number(value), data.unit || "", {
      precision: data.precision,
    });
  };

  const option: EChartsOption = useMemo(() => {
    const showDataZoom = lineConf?.showDataZoom === true;
    const showSymbol = lineConf?.showSymbol === true;
    // 全局展示模式与折线类型
    const globalGraphType = lineConf?.graphType || "line";
    const globalLineType = lineConf?.lineType || "default";
    const queryGraphs = lineConf?.queryGraphs || [];

    const grid: EChartsOption["grid"] = {
      left: 8,
      right: 16,
      top: showLegend && !legendAtBottom ? 32 : 12,
      bottom: showDataZoom
        ? legendAtBottom
          ? 80
          : 56
        : legendAtBottom
          ? 48
          : 28,
      containLabel: true,
    };

    const dataZoom: EChartsOption["dataZoom"] = [
      { type: "inside", start: 0, end: 100, disabled: !showDataZoom },
      {
        type: "slider",
        start: 0,
        end: 100,
        height: 20,
        // 图例在下方时，滑轨上移以避开图例
        bottom: legendAtBottom ? 34 : 12,
        show: showDataZoom,
      },
    ];

    const querySpan = data.isTime ? timeExtent(data.timeValues || []) : undefined;
    // 时间轴用 [时间戳, 数值]，按真实时间定位；否则仍按行序号类目
    const seriePoints = (values?: (number | null)[]) => {
      const list = values || [];
      if (!querySpan) {
        return list;
      }
      return list.map((v, i) => [Number(data.timeValues[i]), v]);
    };

    const series = data.series.map((serie, index) => {
      // 个性化查询样式优先，为空回退全局配置
      const queryGraph = queryGraphs.find((g) => g.queryId === serie.queryId);
      const gType = queryGraph?.graphType || globalGraphType;
      const lineType = queryGraph?.lineType || globalLineType;
      // 自定义颜色 > 单项颜色主题 > 全局颜色主题
      const serieColor =
        queryGraph?.customColor ||
        color.getColorByIndex(
          color.getColorsByTheme(
            queryGraph?.graphTheme || item.commonOptions?.graphTheme,
          ),
          index,
        );

      // 柱状
      if (gType === "bar") {
        return {
          id: serie.id,
          type: "bar" as const,
          name: serie.name,
          data: seriePoints(serie.values),
          itemStyle: { color: serieColor },
          barMaxWidth: 40,
          emphasis: { focus: "series" as const },
        };
      }
      // 散点
      if (gType === "dot") {
        return {
          id: serie.id,
          type: "scatter" as const,
          name: serie.name,
          data: seriePoints(serie.values),
          symbolSize: queryGraph?.lineWidth ?? 6,
          itemStyle: { color: serieColor },
          emphasis: { focus: "series" as const },
        };
      }
      // 折线/面积/虚线
      const lineWidth =
        queryGraph?.lineWidth ??
        (gType === "area" ? 1 : (lineConf?.lineWidth ?? 2));
      const base = {
        id: serie.id,
        type: "line" as const,
        name: serie.name,
        data: seriePoints(serie.values),
        smooth: lineType === "smooth",
        step: lineType === "step" ? ("end" as const) : undefined,
        symbol: "circle",
        symbolSize: 4,
        showSymbol,
        // 默认不打点时，只有打开 triggerEvent 点击折线才会抛出系列事件
        triggerEvent: true,
        lineStyle: {
          color: serieColor,
          width: lineWidth,
          ...(gType === "dash" ? { type: "dashed" as const } : {}),
        },
        itemStyle: { color: serieColor },
        emphasis: { focus: "series" as const },
      };
      if (gType === "area") {
        return {
          ...base,
          areaStyle: {
            color: queryGraph?.fillColor || serieColor,
            opacity: queryGraph?.fillAlpha ?? 0.15,
          },
        };
      }
      return base;
    });
    // 柱状/散点模式下 x 轴两侧留白，避免图形被裁剪
    const hasEdgeSeries = series.some(
      (s) => s.type === "bar" || s.type === "scatter",
    );

    return {
      grid,
      legend: {
        show: showLegend,
        bottom: 0,
        left: "center",
        type: "scroll",
      },
      xAxis: querySpan
        ? {
            type: "time" as const,
            boundaryGap: (hasEdgeSeries
              ? ["4%", "4%"]
              : ["1%", "1%"]) as [string, string],
            axisLine: { onZero: false },
            splitLine: { show: false },
            axisLabel: {
              hideOverlap: true,
              formatter: (val: number | string) =>
                chart.tickTimeLabel(querySpan, val),
            },
          }
        : {
            type: "category" as const,
            data: xLabels,
            boundaryGap: hasEdgeSeries,
            axisLine: { onZero: false },
            splitLine: { show: false },
          },
      yAxis: {
        scale: true,
        splitArea: { show: false },
        axisLabel: {
          formatter: (val: number) => formatAxisValue(val),
        },
      },
      tooltip: {
        trigger: toolTipConf?.type === "one" ? "item" : "axis",
        axisPointer: { type: "line" },
      },
      dataZoom,
      series,
    } as EChartsOption;
  }, [
    i18n.locale,
    lineConf,
    data,
    xLabels,
    legendAtBottom,
    showLegend,
    toolTipConf,
  ]);

  const tooltipTitle = (params: object) => {
    const list = (
      Array.isArray(params) ? params : [params]
    ) as TooltipSerieParam[];
    const first = list[0];
    if (!data.isTime) {
      return first?.name || "";
    }
    const axisTime =
      first?.axisValue ??
      (Array.isArray(first?.value) ? first.value[0] : undefined);
    const num = typeof axisTime === "number" ? axisTime : Number(axisTime);
    if (Number.isFinite(num)) {
      return dayjs(num).format(time.TIME_FORMAT);
    }
    return first?.name || "";
  };

  const tooltipForamt = (params: object) => {
    const list = (
      Array.isArray(params) ? params : [params]
    ) as TooltipSerieParam[];
    return list.map((p) => {
      const serie = data.series.find(
        (s) => s.id === p.seriesId || s.name === p.seriesName,
      );
      return {
        name: p.seriesName || "",
        value: formatSerieValue(serie, Number(pointValue(p.value))),
        color: p.color || serie?.color,
      };
    });
  };

  // 图表实例创建时绑定的是当时的回调。查询返回后若不再重绑，点击会读到空数据
  const dataRef = useRef(data);
  dataRef.current = data;
  const itemRef = useRef(item);
  itemRef.current = item;
  const showRef = useRef(onShowEChartActions);
  showRef.current = onShowEChartActions;

  const openActions = (
    event: UI.EChartEvent | undefined,
    seriesIndex: number,
    dataIndex: number,
  ) => {
    const current = dataRef.current;
    const serie = current.series[seriesIndex];
    if (!serie || dataIndex < 0 || !event) {
      return;
    }
    event.event?.stopPropagation?.();
    event.event?.preventDefault?.();
    const raw = serie.values?.[dataIndex];
    const metric = typeof raw === "number" && Number.isFinite(raw) ? raw : 0;
    const blockItem = itemRef.current;
    const serieData: Query.DataSerie = {
      id: blockItem.id,
      queryId: serie.queryId,
      queryRefId: serie.queryRefId,
      name: serie.name,
      unit: serie.unit,
      precision: serie.precision,
      valueConversion: serie.valueConversion,
      enUnit: serie.enUnit,
      autoCarryOverOfUnits: serie.autoCarryOverOfUnits,
      dimensions: serie.dimensions,
    };
    showRef.current?.(serieData, event, metric);
  };
  const openActionsRef = useRef(openActions);
  openActionsRef.current = openActions;

  const handleClickRef = useRef<
    (params: LineClickParams, chart?: EChartsInstance) => void
  >(() => undefined);
  handleClickRef.current = (params, chart) => {
    const current = dataRef.current;
    let seriesIndex = params.seriesIndex;
    if (seriesIndex == null) {
      seriesIndex = current.series.findIndex(
        (serie) =>
          serie.id === params.seriesId || serie.name === params.seriesName,
      );
    }
    if (seriesIndex == null || seriesIndex < 0) {
      return;
    }
    let dataIndex = params.dataIndex;
    if (dataIndex == null && chart && params.event) {
      try {
        const coord = chart.convertFromPixel({ gridIndex: 0 }, [
          params.event.offsetX,
          params.event.offsetY,
        ]);
        const xValue = Array.isArray(coord) ? coord[0] : coord;
        if (typeof xValue === "number" || typeof xValue === "string") {
          dataIndex = nearestDataIndex(
            current.timeValues,
            xValue,
            current.isTime,
          );
        }
      } catch {
        dataIndex = undefined;
      }
    }
    if (dataIndex == null || dataIndex < 0) {
      return;
    }
    openActionsRef.current(params.event, seriesIndex, dataIndex);
  };

  const onEvents = useMemo(
    () => ({
      click: (params: LineClickParams, chart?: EChartsInstance) => {
        handleClickRef.current(params, chart);
      },
    }),
    [],
  );

  const chartClickRef = useRef<{
    chart: EChartsInstance;
    handler: (event: UI.EChartEvent) => void;
  } | null>(null);
  const readyRef = useRef<(chart: EChartsInstance) => void>(() => undefined);
  readyRef.current = (chart) => {
    const prev = chartClickRef.current;
    if (prev) {
      try {
        prev.chart.getZr().off("click", prev.handler);
      } catch {
        // 旧图表实例已经销毁
      }
    }
    const handler = (event: UI.EChartEvent) => {
      const hit = hitLinePoint(
        chart,
        itemRef.current,
        dataRef.current,
        event.offsetX,
        event.offsetY,
      );
      if (!hit) {
        return;
      }
      openActionsRef.current(event, hit.seriesIndex, hit.dataIndex);
    };
    chart.getZr().on("click", handler);
    chartClickRef.current = { chart, handler };
  };

  useEffect(() => {
    return () => {
      const prev = chartClickRef.current;
      if (!prev) {
        return;
      }
      try {
        prev.chart.getZr().off("click", prev.handler);
      } catch {
        // 图表实例已经销毁
      }
    };
  }, []);

  return (
    <FatEChart
      option={option}
      style={{ width, height }}
      refreshDeps={[data, xLabels, width, height]}
      tooltipConf={toolTipConf}
      tooltipTitle={tooltipTitle}
      tooltipForamt={tooltipForamt}
      legend={
        showLegend
          ? legendConf
          : { position: "none", markAlign: "left", markGraphType: "dot" }
      }
      showingActions={showingActions}
      onChartReady={(chart) => {
        readyRef.current(chart);
      }}
      onEvents={onEvents}
    />
  );
};

export default LineChart;
