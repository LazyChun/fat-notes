import React, { useMemo } from "react";
import { FatEChart } from "components";
import { EChartsOption } from "echarts-for-react";
import { useI18n, useQueryDisplayName } from "hooks";
import { color } from "utils";

interface SingleRadarProps {
  radarLines: Draw.RadarLine[];
  item: Block.Item;
  width: number;
  height: number;
  loading?: boolean;
  empty?: boolean;
  isChild?: boolean;
  index?: number;
  showingActions?: boolean;
  onShowEChartActions?: UI.ShowEChartActionsFunc;
}

const SingleRadar = (props: SingleRadarProps) => {
  const {
    item,
    radarLines,
    width,
    height,
    loading,
    empty,
    isChild,
    showingActions,
    index,
    onShowEChartActions,
  } = props;
  const radar = item.options?.radar;
  const i18n = useI18n();
  const { getQueryDisplayName } = useQueryDisplayName();
  const queries = item.reqParams?.queries;
  const [chartDisplay, toolTipConf, legendConf] = useMemo(() => {
    const chartDisplay = item.commonOptions?.chartDisplay;
    // tooltip配置
    const toolTipConf = item.commonOptions?.tooltip;

    // 图例配置
    const legendConf = item.commonOptions?.legend;
    if (isChild) {
      return [undefined, undefined, undefined];
    }
    return [chartDisplay, toolTipConf, legendConf];
  }, [item.commonOptions, isChild]);

  // 雷达图配置
  const option: EChartsOption = useMemo(() => {
    const maxValues = radar.maxValues || [];
    const colors = color.getColorsByTheme(item.commonOptions.graphTheme);
    const cColor = color.getColorByIndex(colors, index);
    return {
      radar: {
        axisName: {
          show: true,
          overflow: "truncate",
          ellipsis: "...",
        },
        indicator: maxValues.map((v) => {
          const query = queries.find((q) => q.id === v.queryId);
          const displayName = getQueryDisplayName(query);
          const starName = (query?.refId || "") + "-" + displayName;
          return { name: starName, max: v.maxValue };
        }),
      },
      legend: isChild
        ? {
            selectedMode: false,
            icon: "none",
            itemWidth: 0,
            itemGap: 0,
            bottom: "4%",
            textStyle: { overflow: "truncate", width: width - 8 },
          }
        : undefined,
      series: [
        {
          type: "radar",
          // label: { show: true, overflow: "truncate" },
          silent: isChild,
          data: radarLines.map((line, index) => {
            const lColor = color.getColorByIndex(colors, index);
            return {
              name: line.name,
              label: { overflow: "truncate" },
              itemStyle: { color: line.color || cColor || lColor },
              lineStyle: { color: line.color || cColor || lColor },
              value: maxValues.map((v) => {
                const serie = line.series.find((s) => s.queryId === v.queryId);
                return serie?.value;
              }),
            };
          }),
        },
      ],
    };
  }, [radarLines, radar, i18n.locale, item.commonOptions]);

  return (
    <FatEChart
      option={option}
      style={{ width, height }}
      refreshDeps={[chartDisplay]}
      tooltipConf={isChild ? undefined : toolTipConf}
      loading={loading}
      empty={empty}
      showingActions={showingActions}
      legend={isChild ? undefined : legendConf}
      onEvents={
        isChild
          ? {}
          : {
              click: (params: {
                data: Draw.RatioSerie;
                event: UI.EChartEvent;
              }) => {
                const { data, event } = params;
                event.event.stopPropagation();
                event.event.preventDefault();
                onShowEChartActions?.(data, event, data.value);
              },
            }
      }
    />
  );
};

export default SingleRadar;
