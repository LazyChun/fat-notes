import React from "react";
import { useI18n } from "hooks";
import classNames from "classnames";
import styles from "./RadarDisplay.less";
import { FatForm } from "components";
import {
  DisplayCollapse,
  PanelDisplay,
  RelateLabelDisplay,
  BlockName,
  QueryFormatsDisplay,
  TooltipDisplay,
  ChartDisplay,
  GraphTheme,
} from "../Common";
import {
  RadarGraphType,
  RadarDisplayMode,
  MetricMaxValuesDisplay,
} from "./components";

// 雷达图配置
const RadarDisplay = () => {
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <GraphTheme />
          <RadarGraphType />
          <RadarDisplayMode />
        </FatForm>
      </DisplayCollapse>
      <MetricMaxValuesDisplay />
      <QueryFormatsDisplay />
      <RelateLabelDisplay />
      <PanelDisplay />
      <TooltipDisplay />
      <ChartDisplay noLegend />
    </div>
  );
};

export default RadarDisplay;
