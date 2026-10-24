import React, { useMemo } from "react";
import { FatEChart } from "components";
import { useQuery, useUnit, useI18n, useBlockAction, useBoardVariables } from "hooks";
import { EChartsOption } from "echarts-for-react";
import { color, chart } from "utils";
import { replaceBoardVariables } from "@/utils/boardVariable";
import { reverse } from "lodash";

interface BasicHeatProps {
  item: Block.Item;
  inConfig?: boolean;
}

const BasicHeat = (props: BasicHeatProps) => {
  const { item, inConfig } = props;
  const i18n = useI18n();
  const variableValues = useBoardVariables(item.boardId);
  const heat = item.options?.heat;
  const { actionState, onShowEChartActions } = useBlockAction({});
  const { convertUnitStr } = useUnit({ unitSplit: "" });
  const chartDisplay = item.commonOptions?.chartDisplay;
  // tooltip配置
  const toolTipConf = item.commonOptions?.tooltip;
  const { loading, mergeFrames, empty, startTime, endTime } = useQuery({
    bConfig: item,
    loadImmediately: true,
  });

  // 热力图数据
  const data = useMemo(() => {
    return chart.toHeatData(mergeFrames, item, startTime, endTime);
  }, [item, mergeFrames, startTime, endTime]);

  const getSerieByY = (y: number) => {
    return data.series.find((_, index) => index === y);
  };

  // 热力图配置
  const option: EChartsOption = useMemo(() => {
    const colors = color.getGradientColors(heat.gradientType);
    return {
      xAxis: {
        type: "category",
        data: data.xValues,
        splitArea: {
          show: true,
        },
      },
      yAxis: {
        type: "category",
        data: data.yValues,
        splitArea: {
          show: true,
        },
      },
      visualMap: {
        min: data.minValue,
        max: data.maxValue,
        inRange: {
          color: heat?.gradirentReverse ? reverse(colors) : colors,
        },
        calculable: true,
        realtime: false,
      },
      series: [
        {
          name: replaceBoardVariables(
            item.title || item.defaultTitle || "",
            variableValues,
          ),
          type: "heatmap",
          data: data.heatData,
          label: {
            show: heat?.showLabel,
            color: "inherit",
          },
        },
      ],
    };
  }, [heat, i18n.locale, data, item.commonOptions, variableValues]);
  return (
    <FatEChart
      option={option}
      tooltipTitle={(params: {
        data: [x: number, y: number, value: number];
      }) => {
        const [_x, y] = params.data;
        const serie = getSerieByY(y);
        if (!serie) {
          return "";
        }
        const metricNames = serie.metricNames;
        let name = serie.name;
        if (chartDisplay?.hideMetric) {
          const fields = chartDisplay.hideMetricFields;
          if (fields?.includes("tooltip")) {
            metricNames.forEach((mName) => {
              name = name.replaceAll(mName + "_", "");
            });
          }
        }
        return name;
      }}
      tooltipForamt={(params: {
        color: string;
        name: string;
        data: [x: string, y: number, value: number];
      }) => {
        const [_x, y, value] = params.data;
        const serie = getSerieByY(y);
        if (!serie) {
          return [];
        }
        const formatValue = convertUnitStr(value, serie.unit, {
          enUnit: serie.enUnit,
          precision: serie.precision,
          autoCarryOverOfUnits: serie.autoCarryOverOfUnits,
          valueConversion: serie.valueConversion,
        });
        return [
          {
            name: params.name,
            value: formatValue,
            color: params.color,
          },
        ];
      }}
      refreshDeps={[chartDisplay, data.series]}
      showingActions={actionState.visible}
      loading={loading}
      empty={empty}
      tooltipConf={toolTipConf}
    />
  );
};

export default BasicHeat;
