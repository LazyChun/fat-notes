import React from "react";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { InputNumber } from "antd";

const CustomPrecision = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const base = useAppSelector(
    (state) => state.blockEdit.currentBlock.commonOptions
  );
  // 修改进度
  const handleChangePrecision = (v: number) => {
    dispatch(
      onUpdateEditBlock({ path: "commonOptions.precision", value: v })
    );
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.query.format.customPrecision")}
          </DisplayHighLight>
        }
      >
        <InputNumber
          value={base?.precision}
          maxLength={1}
          min={0}
          max={9}
          onChange={(v) => handleChangePrecision(v)}
          placeholder={i18n.text("common.input.placeholder")}
        />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default CustomPrecision;
