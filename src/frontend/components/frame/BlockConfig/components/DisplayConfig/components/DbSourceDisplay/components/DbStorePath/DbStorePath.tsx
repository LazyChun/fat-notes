import React from "react";
import styles from "./DbStorePath.less";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { useI18n } from "hooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Form, Upload, AutoComplete } from "antd";

const DbStorePath = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock
  );
  return (
    <DisplayBox className={styles.container}>
      <Form.Item
        colon={false}
        label={
          <DisplayHighLight>
            {i18n.text("block.dbSource.name.customPath")}
          </DisplayHighLight>
        }
      >
        <AutoComplete
          value={currentBlock.options?.dbSource?.dsInfo?.storePath}
          placeholder={i18n.text("block.dbSource.name.customPath.placeholder")}
        ></AutoComplete>
      </Form.Item>
    </DisplayBox>
  );
};

export default DbStorePath;
