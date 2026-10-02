/*
 * 饼图展示模式配置（下拉选择）
 * options.pie.graphType: pie 饼图 ring 环形图 rose 玫瑰图
 */
import React from "react";
import { Select } from "antd";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

// 展示模式配置
const PieGraphType = () => {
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
            {i18n.text("block.pie.config.graphType")}
          </DisplayHighLight>
        }
      >
        <Select
          style={{ width: "100%" }}
          value={pieOptions?.graphType || "pie"}
          onSelect={(v) =>
            dispatch(
              onUpdateEditBlock({ path: "options.pie.graphType", value: v }),
            )
          }
          options={["pie", "ring", "rose"].map((type) => ({
            value: type,
            label: i18n.text(`block.pie.config.graphType.${type}`),
          }))}
        />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default PieGraphType;
