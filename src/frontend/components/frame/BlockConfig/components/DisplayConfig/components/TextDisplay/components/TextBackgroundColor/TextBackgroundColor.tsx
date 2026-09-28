import React from "react";
import classNames from "classnames";
import styles from "./TextBackgroundColor.less";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { Form, Space } from "antd";
import { useI18n } from "hooks";
import { ColorSelector } from "components";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const TextBackgroundColor = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  // 背景色
  const bgColor = useAppSelector(
    (state) => state.blockEdit.currentBlock?.commonOptions?.bgColor
  );
  // 更新背景色
  const handleChangeBgColor = (color: string) => {
    dispatch(
      onUpdateEditBlock({ path: "commonOptions.bgColor", value: color })
    );
  };
  return (
    <DisplayBox className={classNames(styles.container)}>
      <Form.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.text.config.display.backgroundColor")}
          </DisplayHighLight>
        }
        colon={false}
      >
        <Space>
          <ColorSelector
            value={bgColor}
            onSelect={handleChangeBgColor}
            type={"textBg"}
          />
        </Space>
      </Form.Item>
    </DisplayBox>
  );
};

export default TextBackgroundColor;
