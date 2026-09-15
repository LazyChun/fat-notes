import React from "react";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { Switch } from "antd";

const TabsCentered = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const centered = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.tabs?.tabsCentered
  );
  const handleChange = (centered: boolean) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.tabs.tabsCentered",
        value: centered,
      })
    );
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.tabs.display.tabsCentered")}
          </DisplayHighLight>
        }
      >
        <Switch checked={!!centered} onChange={handleChange} />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default TabsCentered;
