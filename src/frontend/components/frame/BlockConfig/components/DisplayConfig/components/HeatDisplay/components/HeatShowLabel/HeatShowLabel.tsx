import React from "react";
import { FatForm } from "components";
import { DisplayHighLight } from "../../../Common";
import { useI18n } from "hooks";
import { Switch } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

// 热力图是否展示标识
const HeatShowLabel = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const showLabel = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.heat?.showLabel
  );
  // 更新展示标识配置
  const handleChange = (v: boolean) => {
    dispatch(
      onUpdateEditBlock({ path: "options.heat.showLabel", value: v })
    );
  };
  return (
    <FatForm.Item
      label={
        <DisplayHighLight>
          {i18n.text("block.heat.display.showLabel.title")}
        </DisplayHighLight>
      }
    >
      <Switch checked={showLabel} onChange={(v) => handleChange(v)} />
    </FatForm.Item>
  );
};

export default HeatShowLabel;
