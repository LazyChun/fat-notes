import React from "react";
import classNames from "classnames";
import styles from "./TabsPosition.less";
import { Form, Radio } from "antd";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { useI18n } from "hooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const TabsPosition = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock
  );
  const handleChange = (value: string) => {
    dispatch(
      onUpdateEditBlock({ path: "options.dbSource.tabsPosition", value })
    );
  };
  return (
    <DisplayBox className={styles.container}>
      <Form.Item
        colon={false}
        label={
          <DisplayHighLight>
            {i18n.text("block.config.display.dbSource.tabsPosition")}
          </DisplayHighLight>
        }
      >
        <Radio.Group
          onChange={(e) => handleChange(e.target.value)}
          value={currentBlock.options?.dbSource?.tabsPosition}
        >
          <Radio.Button value={"top"}>
            <DisplayHighLight>
              {i18n.text("common.position.top")}
            </DisplayHighLight>
          </Radio.Button>
          <Radio.Button value={"right"}>
            <DisplayHighLight>
              {i18n.text("common.position.right")}
            </DisplayHighLight>
          </Radio.Button>
          <Radio.Button value={"bottom"}>
            <DisplayHighLight>
              {i18n.text("common.position.bottom")}
            </DisplayHighLight>
          </Radio.Button>
          <Radio.Button value={"left"}>
            <DisplayHighLight>
              {i18n.text("common.position.left")}
            </DisplayHighLight>
          </Radio.Button>
        </Radio.Group>
      </Form.Item>
    </DisplayBox>
  );
};

export default TabsPosition;
