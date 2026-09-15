import React from "react";
import classNames from "classnames";
import styles from "./TextHightLight.less";
import {
  DisplayBox,
  DisplayHighLight,
  DisplayMulitHighLightInput,
} from "../../../Common";
import { Form } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const TextHightLight = () => {
  const i18n = useI18n();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock
  );
  const text = currentBlock?.options?.text;
  const dispatch = useAppDispatch();
  const handleChangeTextHighLight = (items: UI.HighLightText[]) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.text.textHighLight",
        value: items,
      })
    );
  };
  return (
    <DisplayBox className={classNames(styles.container)}>
      <Form.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.text.config.display.highlight")}
          </DisplayHighLight>
        }
        colon={false}
      >
        <DisplayMulitHighLightInput
          items={text?.textHighLight || []}
          onChange={handleChangeTextHighLight}
        />
      </Form.Item>
    </DisplayBox>
  );
};

export default TextHightLight;
