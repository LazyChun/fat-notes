import React from "react";
import { DisplayCollapse, DisplayHighLight } from "../../../Common";
import { useI18n } from "hooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { FatForm } from "components";
import { Switch } from "antd";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

// 页签性能配置
const TabsPerformance = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const tabs = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.tabs
  );
  const handleChangeD = (v: boolean) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.tabs.destroyOnHidden",
        value: v,
      })
    );
  };

  const handleChangeF = (v: boolean) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.tabs.forceRender",
        value: v,
      })
    );
  };
  return (
    <DisplayCollapse title={i18n.text("block.display.performance")}>
      <FatForm>
        <FatForm.Item
          label={
            <DisplayHighLight>
              {i18n.text("block.tabs.display.destroyOnHidden")}
            </DisplayHighLight>
          }
        >
          <Switch onChange={handleChangeD} checked={!!tabs?.destroyOnHidden} />
        </FatForm.Item>
        <FatForm.Item
          label={
            <DisplayHighLight>
              {i18n.text("block.tabs.display.forceRender")}
            </DisplayHighLight>
          }
        >
          <Switch onChange={handleChangeF} checked={!!tabs?.forceRender} />
        </FatForm.Item>
      </FatForm>
    </DisplayCollapse>
  );
};

export default TabsPerformance;
