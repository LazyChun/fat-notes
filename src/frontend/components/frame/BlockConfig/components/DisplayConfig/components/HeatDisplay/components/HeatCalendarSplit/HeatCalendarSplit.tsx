import React from "react";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { DisplayHighLight } from "../../../Common";
import { Radio } from "antd";

// 拆分日历热力图
const HeatCalendarSplit = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const splitType = useAppSelector(
    (state) =>
      state.blockEdit.currentBlock?.options?.heat?.calendarSplitType
  );
  const handleChange = (v: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.heat.calendarSplitType",
        value: v,
      })
    );
  };

  return (
    <FatForm.Item
      label={
        <DisplayHighLight>
          {i18n.text("block.heat.display.calendarSplitType.title")}
        </DisplayHighLight>
      }
    >
      <Radio.Group
        value={splitType}
        onChange={(e) => handleChange(e.target.value)}
      >
        <Radio.Button value={"year"}>
          <DisplayHighLight>
            {i18n.text("block.heat.display.calendarSplitType.year")}
          </DisplayHighLight>
        </Radio.Button>
        <Radio.Button value={"month"}>
          <DisplayHighLight>
            {i18n.text("block.heat.display.calendarSplitType.month")}
          </DisplayHighLight>
        </Radio.Button>
        <Radio.Button value={"none"}>
          <DisplayHighLight>
            {i18n.text("block.heat.display.calendarSplitType.none")}
          </DisplayHighLight>
        </Radio.Button>
      </Radio.Group>
    </FatForm.Item>
  );
};

export default HeatCalendarSplit;
