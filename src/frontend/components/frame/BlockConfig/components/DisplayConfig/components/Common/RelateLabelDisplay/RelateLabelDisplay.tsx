import React from "react";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { DisplayCollapse, DisplayHighLight } from "../";
import { FatForm } from "components";
import { Switch } from "antd";
import { BlockType } from "enums";

const isFormLikeBlock = (type?: string) => {
  return (
    type === BlockType.form ||
    type === BlockType.input ||
    type === BlockType.datePicker ||
    type === BlockType.switch ||
    type === BlockType.radio ||
    type === BlockType.checkbox ||
    type === BlockType.select ||
    type === BlockType.mulitSelect ||
    type === BlockType.slider ||
    type === BlockType.autoComplete ||
    type === BlockType.colorPicker ||
    type === BlockType.cascader ||
    type === BlockType.rate ||
    type === BlockType.button ||
    type === BlockType.filter ||
    type === BlockType.timeFilter ||
    type === BlockType.variable
  );
};

const RelateLabelDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const blockType = useAppSelector(
    (state) => state.blockEdit.currentBlock?.type,
  );

  const hideRelateLabel = useAppSelector(
    (state) =>
      state.blockEdit.currentBlock?.commonOptions?.hideRelateLabel,
  );

  const checked = hideRelateLabel ?? isFormLikeBlock(blockType);

  return (
    <DisplayCollapse
      title={i18n.text("block.display.relateLabel")}
      defaultExpand={false}
    >
      <FatForm>
        <FatForm.Item
          label={
            <DisplayHighLight>
              {i18n.text("block.display.hideRelateLabel")}
            </DisplayHighLight>
          }
        >
          <Switch
            checked={checked}
            onChange={(v) =>
              dispatch(
                onUpdateEditBlock({
                  path: "commonOptions.hideRelateLabel",
                  value: v,
                }),
              )
            }
          />
        </FatForm.Item>
      </FatForm>
    </DisplayCollapse>
  );
};

export default RelateLabelDisplay;
