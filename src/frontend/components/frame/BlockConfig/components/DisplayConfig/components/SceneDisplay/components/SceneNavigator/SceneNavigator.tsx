import React from "react";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { Switch } from "antd";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

// 预览时是否展示页面导航栏
const SceneNavigator = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const showNavigator = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.scene?.showNavigator,
  );

  const handleChange = (checked: boolean) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.scene.showNavigator",
        value: checked,
      }),
    );
  };

  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.scene.display.showNavigator")}
          </DisplayHighLight>
        }
      >
        <Switch checked={!!showNavigator} onChange={handleChange} />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default SceneNavigator;
