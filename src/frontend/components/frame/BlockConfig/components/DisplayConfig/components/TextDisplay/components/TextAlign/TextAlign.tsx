import React from "react";
import { Form, Radio, Space } from "antd";
import { useI18n } from "hooks";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import classNames from "classnames";
import styles from "./TextAlign.less";
import {
  VerticalAlignTopOutlined,
  VerticalAlignBottomOutlined,
  VerticalAlignMiddleOutlined,
  AlignLeftOutlined,
  AlignRightOutlined,
  AlignCenterOutlined,
} from "@ant-design/icons";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const TextAlign = () => {
  const i18n = useI18n();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock
  );
  const dispatch = useAppDispatch();
  const hAlign = currentBlock?.options?.text?.hAlign;
  const vAlign = currentBlock?.options?.text?.vAlign;
  const handleChangeHAlign = (value: string) => {
    dispatch(onUpdateEditBlock({ path: "options.text.hAlign", value }));
  };
  const handleChangeVAlign = (value: string) => {
    dispatch(onUpdateEditBlock({ path: "options.text.vAlign", value }));
  };
  return (
    <>
      <DisplayBox className={classNames(styles.container)}>
        <Form.Item
          label={
            <DisplayHighLight>
              {i18n.text("block.text.config.display.align")}
            </DisplayHighLight>
          }
          colon={false}
        >
          <Space size={16}>
            <Radio.Group
              defaultValue={hAlign}
              onChange={(e) => {
                handleChangeHAlign(e.target.value);
              }}
            >
              <Radio.Button value={"left"}>
                <AlignLeftOutlined />
              </Radio.Button>
              <Radio.Button value={"center"}>
                <AlignCenterOutlined />
              </Radio.Button>
              <Radio.Button value={"right"}>
                <AlignRightOutlined />
              </Radio.Button>
            </Radio.Group>
            <Radio.Group
              defaultValue={vAlign}
              onChange={(e) => handleChangeVAlign(e.target.value)}
            >
              <Radio.Button value={"top"}>
                <VerticalAlignTopOutlined />
              </Radio.Button>
              <Radio.Button value={"middle"}>
                <VerticalAlignMiddleOutlined />
              </Radio.Button>
              <Radio.Button value={"bottom"}>
                <VerticalAlignBottomOutlined />
              </Radio.Button>
            </Radio.Group>
          </Space>
        </Form.Item>
      </DisplayBox>
    </>
  );
};

export default TextAlign;
