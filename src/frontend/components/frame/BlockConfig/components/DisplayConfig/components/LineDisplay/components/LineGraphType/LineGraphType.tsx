/*
 * 折线图展示模式配置（图标下拉选择）
 * options.line.graphType: line 折线 area 面积 bar 柱状 dash 虚线 dot 散点
 */
import React from "react";
import classNames from "classnames";
import { Select } from "antd";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import styles from "./LineGraphType.less";
import trendNormal from "./icons/trendNormal.svg";
import trendArea from "./icons/trendArea.svg";
import trendBar from "./icons/trendBar.svg";
import trendDash from "./icons/trendDash.svg";
import trendDot from "./icons/trendDot.svg";

// 展示模式图标
const GRAPH_ICONS: Record<string, string> = {
  line: trendNormal,
  area: trendArea,
  bar: trendBar,
  dash: trendDash,
  dot: trendDot,
};

// 展示模式配置
const LineGraphType = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const lineOptions = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.line,
  );
  // 选项内容：图标 + 文案
  const optionLabel = (type: string) => (
    <span className={styles.optionItem}>
      <span className={styles.iconWrap}>
        <img className={styles.icon} src={GRAPH_ICONS[type]} alt="" />
      </span>
      <span>{i18n.text(`block.line.config.graphType.${type}`)}</span>
    </span>
  );
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.line.config.graphType")}
          </DisplayHighLight>
        }
      >
        <Select
          className={classNames(styles.select)}
          style={{ width: "100%" }}
          value={lineOptions?.graphType || "line"}
          onSelect={(v) =>
            dispatch(
              onUpdateEditBlock({ path: "options.line.graphType", value: v }),
            )
          }
          options={["line", "area", "bar", "dash", "dot"].map((type) => ({
            value: type,
            label: optionLabel(type),
          }))}
        />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default LineGraphType;
