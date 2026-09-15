import React from "react";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { FatForm } from "components";
import { DisplayHighLight } from "../../../Common";
import { Radio } from "antd";

// 雷达图展示模式
const RadarDisplayMode = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const displayMode = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.radar?.displayMode
  );
  // 更新展示模式
  const handleChange = (v: string) => {
    dispatch(
      onUpdateEditBlock({ path: "options.radar.displayMode", value: v })
    );
  };
  return (
    <FatForm.Item
      label={
        <DisplayHighLight>
          {i18n.text("common.displayMode.title")}
        </DisplayHighLight>
      }
    >
      <Radio.Group
        value={displayMode}
        onChange={(e) => handleChange(e.target.value)}
      >
        <Radio value={"single"}>{i18n.text("common.displayMode.single")}</Radio>
        <Radio value={"mulit"}>{i18n.text("common.displayMode.mulit")}</Radio>
      </Radio.Group>
    </FatForm.Item>
  );
};

export default RadarDisplayMode;
