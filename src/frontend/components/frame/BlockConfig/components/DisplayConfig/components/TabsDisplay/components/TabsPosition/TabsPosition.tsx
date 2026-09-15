import React from "react";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { Radio } from "antd";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

// 页签方位
const TabsPosition = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const tabPosition = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.tabs?.tabsPosition
  );
  const handleChange = (position: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.tabs.tabsPosition",
        value: position,
      })
    );
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.tabs.display.tabsPosition")}
          </DisplayHighLight>
        }
      >
        <Radio.Group
          value={tabPosition}
          onChange={(e) => {
            handleChange(e.target.value);
          }}
        >
          <Radio.Button value={"left"}>
            <DisplayHighLight>
              {i18n.text("common.position.left")}
            </DisplayHighLight>
          </Radio.Button>
          <Radio.Button value={"top"}>
            <DisplayHighLight>
              {i18n.text("common.position.top")}
            </DisplayHighLight>
          </Radio.Button>
          <Radio.Button value={"right"}>
            <DisplayHighLight>
              {i18n.text("common.position.right")}
            </DisplayHighLight>
          </Radio.Button>
          <Radio.Button value={"bottom"}>
            <DisplayHighLight>
              {i18n.text("common.position.bottom")}
            </DisplayHighLight>
          </Radio.Button>
        </Radio.Group>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default TabsPosition;
