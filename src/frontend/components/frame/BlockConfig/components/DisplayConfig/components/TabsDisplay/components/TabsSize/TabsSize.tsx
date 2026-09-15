import React from "react";
import { useI18n } from "hooks";
import { Radio } from "antd";
import { FatForm } from "components";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const TabsSize = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const tabsSize = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.tabs?.tabsSize
  );
  const handleChange = (tabsSize: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.tabs.tabsSize",
        value: tabsSize,
      })
    );
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.tabs.display.tabsSize")}
          </DisplayHighLight>
        }
      >
        <Radio.Group
          value={tabsSize}
          onChange={(e) => {
            handleChange(e.target.value);
          }}
        >
          <Radio.Button value={"small"}>
            <DisplayHighLight>
              {i18n.text("common.size.small")}
            </DisplayHighLight>
          </Radio.Button>
          <Radio.Button value={"middle"}>
            <DisplayHighLight>
              {i18n.text("common.size.middle")}
            </DisplayHighLight>
          </Radio.Button>
          <Radio.Button value={"large"}>
            <DisplayHighLight>
              {i18n.text("common.size.large")}
            </DisplayHighLight>
          </Radio.Button>
        </Radio.Group>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default TabsSize;
