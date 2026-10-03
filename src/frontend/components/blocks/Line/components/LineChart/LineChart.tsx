/*
 * LineChart - ECharts 折线图绘制
 */
import React, { useMemo } from "react";
import { FatEChart } from "components";
import { EChartsOption } from "echarts-for-react";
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
      onEvents={{
        click: (params: {
          seriesId?: string;
          seriesName?: string;
          value?: number | string | (number | string | null)[];
          event: UI.EChartEvent;
        }) => {
          const { event } = params;
          event?.event?.stopPropagation?.();
          event?.event?.preventDefault?.();
          const serie = data.series.find(
            (s) => s.id === params.seriesId || s.name === params.seriesName,
          );
          if (!serie) {
            return;
          }
          const serieData: Query.DataSerie = {
            id: item.id,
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
          onShowEChartActions?.(
            serieData,
            event,
            Number(pointValue(params.value) ?? 0) || 0,
          );
        },
      }}
    />
  );
};

export default LineChart;
