/*
 * 玫瑰图等分配置（下拉选择）
 * options.pie.roseType: radius 半径 area 等分
 */
import React from "react";
import { Select } from "antd";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

// 玫瑰图等分配置
const PieRoseType = () => {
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
            {i18n.text("block.pie.config.roseType")}
          </DisplayHighLight>
        }
      >
        <Select
          style={{ width: "100%" }}
          value={pieOptions?.roseType || "radius"}
          onSelect={(v) =>
            dispatch(
              onUpdateEditBlock({ path: "options.pie.roseType", value: v }),
            )
          }
          options={["radius", "area"].map((type) => ({
            value: type,
            label: i18n.text(`block.pie.config.roseType.${type}`),
          }))}
        />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default PieRoseType;
