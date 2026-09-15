import React from "react";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { FatForm } from "components";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { Switch } from "antd";

// 折叠配置
const SplitterCollapsible = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const splitter = useAppSelector(
    (state) => state.blockEdit?.currentBlock?.options?.splitter
  );
  const hanldeChange = (enable: boolean) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.splitter.collapsibleEnable",
        value: enable,
      })
    );
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.splitter.display.collapsible")}
          </DisplayHighLight>
        }
      >
        <Switch
          onChange={hanldeChange}
          checked={!!splitter.collapsibleEnable}
        />
        <div></div>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default SplitterCollapsible;
