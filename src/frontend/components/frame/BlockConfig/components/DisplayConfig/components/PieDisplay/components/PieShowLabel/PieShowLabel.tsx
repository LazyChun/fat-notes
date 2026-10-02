/*
 * 饼图展示标签配置（开关）
 * options.pie.showLabel
 */
import React from "react";
import { Switch } from "antd";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

// 展示标签配置
const PieShowLabel = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const pieOptions = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.pie,
  );
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.pie.config.showLabel")}
          </DisplayHighLight>
        }
      >
        <Switch
          size="small"
          checked={pieOptions?.showLabel ?? false}
          onChange={(v) =>
            dispatch(onUpdateEditBlock({ path: "options.pie.showLabel", value: v }))
          }
        />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default PieShowLabel;
