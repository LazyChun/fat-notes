/*
 * 序列样式单查询编辑项（展示模式/线宽/主题/颜色/折线类型/面积填充）
 * 折线类型为文字按钮，再次点击取消选择（回退全局配置）
 */
import React from "react";
import classNames from "classnames";
import { useI18n } from "hooks";
import { isNil } from "lodash";
import {
  AutoComplete,
  ColorPicker,
  InputNumber,
  Radio,
  Select,
  Space,
} from "antd";
import styles from "./QueryGraph.less";

interface QueryGraphProps {
  // 查询名称（refId）
  queryName: string;
  // 单查询样式配置
  queryGraph: BlockOptions.LineQueryGraph;
  // 全局展示模式（单项为空时的回退值）
  defaultGraphType?: string;
  // 更新回调
  onUpdate: (key: string, value: unknown) => void;
}

// 序列样式单查询编辑项
const QueryGraph = (props: QueryGraphProps) => {
  const { queryName, queryGraph, defaultGraphType, onUpdate } = props;
  const i18n = useI18n();
  const gType = queryGraph.graphType || defaultGraphType;
  const lineType = queryGraph.lineType;
  // 折线类型再次点击取消选择
  const handleLineTypeSelect = (lType: string) => {
    if (lineType === lType) {
      onUpdate("lineType", undefined);
    } else {
      onUpdate("lineType", lType);
    }
  };
  return (
    <div className={classNames(styles.graphItem)}>
      <div className={classNames(styles.row)}>
        <span className={classNames(styles.queryName)}>{queryName}</span>
      </div>
      <div className={classNames(styles.row)}>
        <Select
          size="small"
          style={{ minWidth: 90 }}
          allowClear
          value={queryGraph.graphType}
          onClear={() => onUpdate("graphType", undefined)}
          onSelect={(v) => onUpdate("graphType", v)}
          placeholder={i18n.text("block.line.config.graphType")}
          options={(["line", "area", "bar", "dash", "dot"] as const).map(
            (v) => ({
              value: v,
              label: i18n.text(`block.line.config.graphType.${v}`),
            }),
          )}
        />
        {["line", "area", "dot", "dash"].includes(gType || "") && (
          <AutoComplete
            size="small"
            allowClear
            style={{ minWidth: 84 }}
            value={
              isNil(queryGraph.lineWidth)
                ? undefined
                : String(queryGraph.lineWidth)
            }
            onClear={() => onUpdate("lineWidth", undefined)}
            placeholder={i18n.text(
              gType === "dot"
                ? "block.line.config.dotWidth"
                : "block.line.config.lineWidth",
            )}
            onChange={(v) => {
              if (isNil(v) || String(v) === "") {
                onUpdate("lineWidth", undefined);
                return;
              }
              const value = Number(v);
              if (!Number.isNaN(value) && value >= 0 && value <= 100) {
                onUpdate("lineWidth", value);
              }
            }}
            options={[1, 2, 4, 6, 8, 10].map((v) => ({ value: String(v) }))}
          />
        )}
        <Select
          size="small"
          style={{ minWidth: 84 }}
          allowClear
          value={queryGraph.graphTheme}
          onClear={() => onUpdate("graphTheme", undefined)}
          onSelect={(v) => onUpdate("graphTheme", v)}
          placeholder={i18n.text("block.trend.config.graphTheme.title")}
          options={(["classic", "cold", "hot"] as const).map((v) => ({
            value: v,
            label: i18n.text(`block.trend.config.graphTheme.${v}`),
          }))}
        />
        <ColorPicker
          size="small"
          value={queryGraph.customColor}
          onChange={(color) => onUpdate("customColor", color.toHexString())}
        />
      </div>
      <div className={classNames(styles.row)}>
        {["line", "area", "dash"].includes(gType || "") && (
          <Radio.Group size="small" value={lineType}>
            <Radio.Button
              value="default"
              onClick={() => handleLineTypeSelect("default")}
            >
              {i18n.text("block.line.config.lineType.default")}
            </Radio.Button>
            <Radio.Button
              value="smooth"
              onClick={() => handleLineTypeSelect("smooth")}
            >
              {i18n.text("block.line.config.lineType.smooth")}
            </Radio.Button>
            <Radio.Button
              value="step"
              onClick={() => handleLineTypeSelect("step")}
            >
              {i18n.text("block.line.config.lineType.step")}
            </Radio.Button>
          </Radio.Group>
        )}
        {gType === "area" && (
          <Space size={8}>
            <InputNumber
              size="small"
              style={{ minWidth: 64 }}
              min={0}
              max={1}
              step={0.1}
              value={queryGraph.fillAlpha}
              onChange={(v) => onUpdate("fillAlpha", v)}
            />
            <ColorPicker
              size="small"
              value={queryGraph.fillColor}
              onChange={(color) => onUpdate("fillColor", color.toHexString())}
            />
          </Space>
        )}
      </div>
    </div>
  );
};

export default QueryGraph;
