import React from "react";
import { useI18n } from "hooks";
import { Form, Switch } from "antd";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const AutoNewline = () => {
  const i18n = useI18n();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock
  );
  const dispatch = useAppDispatch();
  const handleChangeChecked = (checked: boolean) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.text.autoNewline",
        value: checked,
      })
    );
  };
  return (
    <DisplayBox>
      <Form.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.text.config.display.autoNewline")}
          </DisplayHighLight>
        }
        colon={false}
      >
        <Switch
          checked={currentBlock.options?.text?.autoNewline}
          onChange={(checked) => handleChangeChecked(checked)}
        />
      </Form.Item>
    </DisplayBox>
  );
};

export default AutoNewline;
