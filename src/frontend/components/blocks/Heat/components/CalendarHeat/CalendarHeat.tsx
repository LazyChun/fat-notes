import React, { useMemo } from "react";
import { FatEChart } from "components";
import { useQuery, useUnit, useI18n, useBlockAction } from "hooks";
import { EChartsOption } from "echarts-for-react";

interface CalendarHeatProps {
  item: Block.Item;
  inConfig?: boolean;
}

const CalendarHeat = (props: CalendarHeatProps) => {
  const { item, inConfig } = props;
  const i18n = useI18n();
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

  // 热力图配置
  const option: EChartsOption = useMemo(() => {
    return {};
  }, []);
  return (
    <FatEChart
      option={option}
      tooltipForamt={() => {
        return [];
      }}
      refreshDeps={[chartDisplay]}
      showingActions={actionState.visible}
      loading={loading}
      empty={empty}
      tooltipConf={toolTipConf}
    ></FatEChart>
  );
};

export default CalendarHeat;
