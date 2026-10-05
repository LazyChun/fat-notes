/*
 * PieChart - ECharts 饼图绘制
 * 展示模式：pie 饼图 / ring 环形图 / rose 玫瑰图
 */
import React, { useMemo } from "react";
import { FatEChart } from "components";
import { EChartsOption } from "echarts-for-react";
import { useI18n } from "hooks";
import { color } from "utils";

interface PieChartProps {
  item: Block.Item;
  data: Draw.RatioSerie[];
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

const PieChart = (props: PieChartProps) => {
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
  const pieConf = item.options?.pie;
  const toolTipConf = item.commonOptions?.tooltip;
  const legendConf = item.commonOptions?.legend;
  const chartDisplay = item.commonOptions?.chartDisplay;

  // 图例展示由公共图例配置的位置决定（none为隐藏），默认位于下方
  const showLegend = legendConf?.position !== "none";

  // 按分片自身单位/精度格式化
  const formatSerieValue = (
    serie: Draw.RatioSerie | undefined,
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

  // 隐藏指标名：从名称中去除 指标名_ 前缀
  const hideMetricName = (name: string, metricNames: string[]) => {
    let newName = name;
    metricNames.forEach((mName) => {
      newName = newName.replaceAll(mName + "_", "");
    });
    return newName;
  };

  // 隐藏指标区域判断
  const hideMetricAt = (field: string) => {
    return (
      chartDisplay?.hideMetric &&
      (chartDisplay.hideMetricFields || []).includes(field)
    );
  };

  const option: EChartsOption = useMemo(() => {
    const gType = pieConf?.graphType || "pie";
    const colors = color.getColorsByTheme(item.commonOptions?.graphTheme);
    const showLabel = pieConf?.showLabel === true;
    // 内径：饼图为实心，环形图/玫瑰图带内径
    let innerRadius = "0";
    let roseType: boolean | string = false;
    if (gType === "ring") {
      innerRadius = "40%";
    } else if (gType === "rose") {
      innerRadius = "20%";
      roseType = pieConf?.roseType || "radius";
    }

    return {
      color: colors,
      tooltip: {
        trigger: "item",
      },
      series: [
        {
          type: "pie",
          radius: [innerRadius, "75%"],
          roseType,
          data,
          label: {
            show: showLabel,
            color: "inherit",
            formatter: (params: { data: Draw.RatioSerie; percent: number }) => {
              const serieData = params.data;
              let name = serieData.name;
              if (hideMetricAt("label")) {
                name = hideMetricName(name, serieData.metricNames || []);
              }
              const formatValue = formatSerieValue(
                serieData,
                serieData.value || 0,
              );
              const displayValue = `${formatValue} (${params.percent}%)`;
              return [
                "{name|" + name + "}",
                "{value|" + displayValue + "}",
              ].join("\n");
            },
            position: "outside",
            rich: {
              name: {
                color: "#333",
                fontSize: 12,
                lineHeight: 20,
              },
              value: {
                color: "#9ca1a9",
                fontSize: 12,
                lineHeight: 20,
              },
            },
          },
          labelLayout: {
            hideOverlap: true,
          },
          labelLine: {
            show: showLabel,
          },
          itemStyle: {
            borderRadius: gType === "rose" ? 3 : 0,
          },
        },
      ],
    } as EChartsOption;
  }, [pieConf, i18n.locale, data, item.commonOptions]);

  const tooltipTitle = (params: object) => {
    const { data: serieData } = params as { data: Draw.RatioSerie };
    let name = serieData?.name || "";
    if (hideMetricAt("tooltip")) {
      name = hideMetricName(name, serieData?.metricNames || []);
    }
    return name;
  };

  const tooltipForamt = (params: object) => {
    const {
      data: serieData,
      percent,
      color: serieColor,
    } = params as {
      data: Draw.RatioSerie;
      percent: number;
      color: string;
    };
    const formatValue = formatSerieValue(serieData, serieData?.value || 0);
    return [
      {
        name: i18n.text("common.currentValue"),
        value: `${formatValue} (${percent}%)`,
        color: serieColor,
      },
    ];
  };

  const legendFormat = (name: string) => {
    if (hideMetricAt("legend")) {
      const serie = data.find((i) => i.name === name);
      return hideMetricName(name, serie?.metricNames || []);
    }
    return name;
  };

  return (
    <FatEChart
      option={option}
      style={{ width, height }}
      refreshDeps={[data, width, height]}
      tooltipConf={toolTipConf}
      tooltipTitle={tooltipTitle}
      tooltipForamt={tooltipForamt}
      legend={
        showLegend
          ? legendConf
          : { position: "none", markAlign: "left", markGraphType: "dot" }
      }
      legendFormat={legendFormat}
      showingActions={showingActions}
      onEvents={{
        click: (params: { data?: Draw.RatioSerie; event: UI.EChartEvent }) => {
          const { event } = params;
          event?.event?.stopPropagation?.();
          event?.event?.preventDefault?.();
          const serie = params.data;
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
            Number(serie.value ?? 0) || 0,
          );
        },
      }}
    />
  );
};

export default PieChart;
