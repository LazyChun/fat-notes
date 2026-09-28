import React from "react";
import { useI18n } from "hooks";
import classNames from "classnames";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import styles from "./VMLegendPosition.less";
import { Select } from "antd";
import { FatForm } from "components";

const LEGEND_POSITION_KEYS = ["bottom", "right", "left", "none"];

const VMLegendPosition = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  // 图例位置
  const position = useAppSelector(
    (state) =>
      state.blockEdit.currentBlock?.commonOptions?.vLegend?.position
  );
  // 更新位置
  const handleChangePosition = (position: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.vLegend.position",
        value: position,
      })
    );
  };
  return (
    <DisplayBox className={classNames(styles.container)}>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.config.legend.position")}
          </DisplayHighLight>
        }
        colon={false}
      >
        <Select
          placeholder={i18n.text("block.config.legend.position.placeholder")}
          value={position}
          onSelect={(v) => handleChangePosition(v)}
        >
          {LEGEND_POSITION_KEYS.map((item) => {
            return (
              <Select.Option key={item} value={item}>
                <DisplayHighLight>
                  {i18n.text("block.config.legend.position." + item)}
                </DisplayHighLight>
              </Select.Option>
            );
          })}
        </Select>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default VMLegendPosition;
