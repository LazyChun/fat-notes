import React from "react";
import { Switch } from "antd";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

// 延迟渲染配置
const SplitterLazy = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const lazy = useAppSelector(
    (state) => state.blockEdit?.currentBlock?.options?.splitter?.lazy
  );

  const handleChange = (show: boolean) => {
    dispatch(
      onUpdateEditBlock({ path: "options.splitter.lazy", value: show })
    );
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.splitter.display.lazy")}
          </DisplayHighLight>
        }
      >
        <Switch onChange={handleChange} checked={!!lazy} />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default SplitterLazy;
