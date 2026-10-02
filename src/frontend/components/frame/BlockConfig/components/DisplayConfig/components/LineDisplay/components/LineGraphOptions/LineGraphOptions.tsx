/*
 * 折线图图形选项（缩放滑轨/标记点/线宽）
 * 展示模式与折线类型由 LineGraphType / LineType 组件承担
 */
import React from "react";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { FatForm } from "components";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { Switch, InputNumber } from "antd";

// 折线图图形选项
const LineGraphOptions = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const lineOptions = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.line,
  );
  // 更新折线图配置项
  const handleUpdate = (key: string, value: unknown) => {
    dispatch(onUpdateEditBlock({ path: `options.line.${key}`, value }));
  };
  // 开关项
  const switchItems: {
    key: "showDataZoom" | "showSymbol";
    labelKey: string;
    defaultValue: boolean;
  }[] = [
    {
      key: "showDataZoom",
      labelKey: "block.line.config.showDataZoom",
      defaultValue: false,
    },
    {
      key: "showSymbol",
      labelKey: "block.line.config.showSymbol",
      defaultValue: false,
    },
  ];
  return (
    <DisplayBox>
      {switchItems.map((item) => {
        const checked = lineOptions?.[item.key] ?? item.defaultValue;
        return (
          <FatForm.Item
            key={item.key}
            label={
              <DisplayHighLight>{i18n.text(item.labelKey)}</DisplayHighLight>
            }
          >
            <Switch
              size="small"
              checked={checked}
              onChange={(v) => handleUpdate(item.key, v)}
            />
          </FatForm.Item>
        );
      })}
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.line.config.lineWidth")}
          </DisplayHighLight>
        }
      >
        <InputNumber
          size="small"
          min={1}
          max={10}
          value={lineOptions?.lineWidth ?? 2}
          onChange={(v) => handleUpdate("lineWidth", v ?? 2)}
        />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default LineGraphOptions;
