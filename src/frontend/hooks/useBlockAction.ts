/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:45:27
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 02:45:27
 */
import { BlockActionsContext, TimeContext } from "contexts";
import { useContext } from "react";
import { useUnit } from "hooks";

interface UseBlockActionProps {
  width?: number;
  height?: number;
  startTime?: string;
  endTime?: string;
  relativeTime?: string;
}

const useBlockAction = (props: UseBlockActionProps) => {
  const {
    width: w,
    height: h,
    startTime: sTime,
    endTime: eTime,
    relativeTime: rTime,
  } = props;
  // 时间
  const {
    startTime: gStartTime,
    endTime: gEndTime,
    relativeTime: gRelativeTime,
  } = useContext(TimeContext);
  // 事件popover设置
  const { actionState, setActionState } = useContext(BlockActionsContext);
  const { convertUnitStr } = useUnit({ unitSplit: "" });
  // 展示事件
  const onShowActions: UI.ShowActionsFunc = (params: UI.ActionShowParams) => {
    const {
      posX,
      posY,
      serieId,
      mValue,
      dValue,
      mUnit,
      xValue,
      dimensions,
      startTime,
      endTime,
      relativeTime,
      startTimestamp,
      endTimestamp,
      width,
      height,
    } = params;
    const finalStartTime = startTime || sTime || gStartTime;
    const finalEndTime = endTime || eTime || gEndTime;
    const finalRelativeTime = relativeTime || rTime || gRelativeTime;
    const finalW = width || w;
    const finalH = height || h;
    setActionState({
      ...actionState,
      visible: true,
      posX,
      posY,
      blockH: finalH,
      blockW: finalW,
      data: {
        dimensions,
        mValue,
        dValue,
        mUnit,
        xValue,
        serieId,
        startTime: finalStartTime,
        endTime: finalEndTime,
        startTimestamp: startTimestamp || finalStartTime,
        endTimestamp: endTimestamp || finalEndTime,
      },
    });
  };

  // 展示图表事件
  const onShowEChartActions: UI.ShowEChartActionsFunc = (
    serieData: Query.DataSerie,
    event: UI.EChartEvent,
    metricValue: number,
    displayMetricValue?: string,
    time?: {
      startTime?: string;
      endTime?: string;
      startTimestamp?: string;
      endTimestamp?: string;
    },
  ) => {
    const formatValue = convertUnitStr(metricValue, serieData.unit, {
      enUnit: serieData.enUnit,
      precision: serieData.precision,
      autoCarryOverOfUnits: serieData.autoCarryOverOfUnits,
      valueConversion: serieData.valueConversion,
    });
    onShowActions({
      posX: event.event.x,
      posY: event.event.y,
      serieId: serieData.id,
      mValue: metricValue,
      dValue: displayMetricValue || formatValue,
      mUnit: serieData.unit,
      dimensions: serieData.dimensions,
      startTime: time?.startTime,
      endTime: time?.endTime,
      startTimestamp: time?.startTimestamp,
      endTimestamp: time?.endTimestamp,
    });
  };

  return { actionState, onShowActions, onShowEChartActions };
};

export default useBlockAction;
