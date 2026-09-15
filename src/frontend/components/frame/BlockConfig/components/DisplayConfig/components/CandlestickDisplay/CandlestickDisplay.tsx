/*
 * K线图展示配置
 */
import React from "react";
import classNames from "classnames";
import { useI18n } from "hooks";
import { FatForm } from "components";
import styles from "./CandlestickDisplay.less";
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
  CandlestickQueryMapping,
  CandlestickColors,
  CandlestickCustomLines,
} from "./components";

// K线图展示配置
const CandlestickDisplay = () => {
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <GraphTheme />
        </FatForm>
      </DisplayCollapse>
      <CandlestickQueryMapping />
      <CandlestickColors />
      <CandlestickCustomLines />
      <QueryFormatsDisplay />
      <RelateLabelDisplay />
      <PanelDisplay />
      <TooltipDisplay />
      <ChartDisplay noLegend />
    </div>
  );
};

export default CandlestickDisplay;
