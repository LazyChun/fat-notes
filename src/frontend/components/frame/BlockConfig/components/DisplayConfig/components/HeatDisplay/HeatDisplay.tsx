import React from "react";
import { useI18n } from "hooks";
import {
  DisplayCollapse,
  PanelDisplay,
  RelateLabelDisplay,
  BlockName,
  QueryFormatsDisplay,
  TooltipDisplay,
  ChartDisplay,
  GradientColorsDisplay,
} from "../Common";
import { FatForm } from "components";
import classNames from "classnames";
import styles from "./HeatDisplay.less";
import { HeatGraphType, HeatShowLabel, HeatCalendarSplit } from "./components";
import { useAppSelector } from "reducers/store";
import { BlockType } from "enums";
import { When } from "react-if";
// 热力图配置
const HeatDisplay = () => {
  const i18n = useI18n();
  const heat = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.heat
  );
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <HeatGraphType />
          <HeatShowLabel />
          <When condition={heat?.graphType === "calendar"}>
            <HeatCalendarSplit />
          </When>
        </FatForm>
      </DisplayCollapse>
      <QueryFormatsDisplay />
      <GradientColorsDisplay gradientConf={heat} blockType={BlockType.heat} />
      <RelateLabelDisplay />
      <PanelDisplay />
      <TooltipDisplay />
      <ChartDisplay noLegend />
    </div>
  );
};

export default HeatDisplay;
