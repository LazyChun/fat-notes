import React from "react";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { FatForm } from "components";
import { DisplayHighLight } from "../../../Common";
import { Select } from "antd";

// 雷达图表类型配置
const RadarGraphType = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const graphType = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.radar?.graphType
  );
  // 更新图形类型
  const handleChange = (v: string) => {
    dispatch(
      onUpdateEditBlock({ path: "options.radar.graphType", value: v })
    );
  };
  return (
    <FatForm.Item
      label={
        <DisplayHighLight>
          {i18n.text("block.ratio.display.graphType.title")}
        </DisplayHighLight>
      }
    >
      <Select value={graphType} onSelect={(v) => handleChange(v)}>
        <Select.Option value={"basic"}>
          <DisplayHighLight>
            {i18n.text("block.radar.display.graphType.basic")}
          </DisplayHighLight>
        </Select.Option>
        <Select.Option value={"aqi"}>
          <DisplayHighLight>
            {i18n.text("block.radar.display.graphType.aqi")}
          </DisplayHighLight>
        </Select.Option>
      </Select>
    </FatForm.Item>
  );
};

export default RadarGraphType;
