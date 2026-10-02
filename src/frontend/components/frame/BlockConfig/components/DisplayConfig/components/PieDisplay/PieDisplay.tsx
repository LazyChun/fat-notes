/*
 * 饼图展示配置
 * 样式：名称 → 展示模式 → 颜色主题 → 玫瑰图等分（玫瑰图时展示）→ 展示标签
 */
import React from "react";
import classNames from "classnames";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { useAppSelector } from "reducers/store";
import styles from "./PieDisplay.less";
import {
  DisplayCollapse,
  PanelDisplay,
  RelateLabelDisplay,
  BlockName,
  QueryFormatsDisplay,
  TooltipDisplay,
  LegendDisplay,
  ChartDisplay,
  GraphTheme,
} from "../Common";
import { PieGraphType, PieRoseType, PieShowLabel } from "./components";

// 饼图展示配置
const PieDisplay = () => {
  const i18n = useI18n();
  const graphType = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.pie?.graphType || "pie",
  );
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <PieGraphType />
          <GraphTheme />
          {/* 玫瑰图模式下可配置等分方式 */}
          {graphType === "rose" && <PieRoseType />}
          <PieShowLabel />
        </FatForm>
      </DisplayCollapse>
      <QueryFormatsDisplay />
      <RelateLabelDisplay />
      <PanelDisplay />
      <TooltipDisplay />
      <LegendDisplay />
      <ChartDisplay />
    </div>
  );
};

export default PieDisplay;
