import React from "react";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { Radio } from "antd";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

// 分割面板方向
const SplitterDirection = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock
  );
  const direction =
    currentBlock?.options?.splitter?.direction || "horizontal";
  const hanldeUpdateDirection = (direction: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.splitter.direction",
        value: direction,
      })
    );
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.splitter.display.direction")}
          </DisplayHighLight>
        }
      >
        <Radio.Group
          value={direction}
          onChange={(e) => {
            hanldeUpdateDirection(e.target.value);
          }}
        >
          <Radio.Button value={"horizontal"}>
            <DisplayHighLight>
              {i18n.text("block.splitter.display.direction.horizontal")}
            </DisplayHighLight>
          </Radio.Button>
          <Radio.Button value={"vertical"}>
            <DisplayHighLight>
              {i18n.text("block.splitter.display.direction.vertical")}
            </DisplayHighLight>
          </Radio.Button>
        </Radio.Group>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default SplitterDirection;
