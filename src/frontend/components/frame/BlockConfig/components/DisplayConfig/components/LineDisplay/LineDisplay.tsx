/*
 * 折线图展示配置
 * 样式：名称 → 展示模式 → 颜色主题 → 折线类型（折线/虚线/面积时展示）→ 缩放/标记点/线宽
 * 序列样式：按查询项个性化配置（默认收起）
 */
import React from "react";
import classNames from "classnames";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { useAppSelector } from "reducers/store";
import styles from "./LineDisplay.less";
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
import {
  LineGraphType,
  LineType,
  LineGraphOptions,
  QueryGraphs,
} from "./components";

// 折线图展示配置
const LineDisplay = () => {
  const i18n = useI18n();
  const graphType = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.line?.graphType || "line",
  );
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <LineGraphType />
          <GraphTheme />
          {/* 折线/虚线/面积模式下可配置折线类型 */}
          {["line", "dash", "area"].includes(graphType) && <LineType />}
          <LineGraphOptions />
        </FatForm>
      </DisplayCollapse>
      <DisplayCollapse
        title={i18n.text("block.line.config.queryGraphs")}
        defaultExpand={false}
      >
        <QueryGraphs />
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

export default LineDisplay;
