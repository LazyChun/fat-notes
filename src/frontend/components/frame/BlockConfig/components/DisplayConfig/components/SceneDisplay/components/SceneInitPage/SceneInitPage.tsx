import React from "react";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { Select } from "antd";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

// 场景初始页面 预览/运行时首次展示的页面
const SceneInitPage = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const scene = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.scene,
  );
  const boxs = scene?.boxs || [];
  const value = boxs.some((b) => b.id === scene?.selectedBox)
    ? scene?.selectedBox
    : boxs[0]?.id;

  const handleChange = (boxId: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.scene.selectedBox",
        value: boxId,
      }),
    );
  };

  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.scene.display.initPage")}
          </DisplayHighLight>
        }
      >
        <Select
          style={{ width: "100%" }}
          value={value}
          onChange={handleChange}
          options={boxs.map((box, index) => ({
            value: box.id,
            label: box.name || i18n.text("block.scene.pageName") + (index + 1),
          }))}
        />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default SceneInitPage;
