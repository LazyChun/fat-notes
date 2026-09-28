import React from "react";
import { useI18n } from "hooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { DisplayBox, DisplayHighLight } from "../";
import { FatForm } from "components";
import { Switch } from "antd";

// 展示子组件个数
const ShowCount = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const showCount = useAppSelector(
    (state) => state.blockEdit.currentBlock.commonOptions?.showCount
  );
  const handleChange = (v: boolean) => {
    dispatch(
      onUpdateEditBlock({ path: "commonOptions.showCount", value: v })
    );
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.display.showCount")}
          </DisplayHighLight>
        }
      >
        <Switch checked={!!showCount} onChange={handleChange} />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default ShowCount;
