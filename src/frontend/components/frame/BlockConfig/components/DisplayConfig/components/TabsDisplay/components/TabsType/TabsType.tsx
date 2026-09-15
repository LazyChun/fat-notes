import React from "react";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { Select } from "antd";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const TabsType = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const tabsType = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.tabs?.tabsType
  );
  const handleChange = (tabsType: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.tabs.tabsType",
        value: tabsType,
      })
    );
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.tabs.display.tabsType")}
          </DisplayHighLight>
        }
      >
        <Select value={tabsType} onSelect={handleChange}>
          <Select.Option value={"line"}>
            <DisplayHighLight>
              {i18n.text("block.tabs.display.tabsType.line")}
            </DisplayHighLight>
          </Select.Option>
          <Select.Option value={"card"}>
            <DisplayHighLight>
              {i18n.text("block.tabs.display.tabsType.card")}
            </DisplayHighLight>
          </Select.Option>
        </Select>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default TabsType;
