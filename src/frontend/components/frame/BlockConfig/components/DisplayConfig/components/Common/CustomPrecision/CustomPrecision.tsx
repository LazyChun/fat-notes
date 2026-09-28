import React from "react";
import { InputNumber } from "antd";
import { FatForm } from "components";
import { DisplayBox, DisplayHighLight } from "../";
import { useI18n } from "hooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import styles from "./CustomPrecision.less";

// 自定义精度
const CustomPrecision = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const precision = useAppSelector(
    (state) => state.blockEdit.currentBlock.commonOptions?.precision
  );
  // 输入标题
  const handleChangePrecision = (precision: number) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.precision",
        value: precision,
      })
    );
  };
  return (
    <DisplayBox className={styles.container}>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.config.customPresion")}
          </DisplayHighLight>
        }
      >
        <DisplayHighLight
          text={
            String(precision) ||
            i18n.text("block.config.customPresion.placeholder")
          }
        >
          <InputNumber
            value={precision}
            placeholder={i18n.text("block.config.customPresion.placeholder")}
            onChange={(value) => handleChangePrecision(value)}
          />
        </DisplayHighLight>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default CustomPrecision;
