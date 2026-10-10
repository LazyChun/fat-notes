import React from "react";
import styles from "./DbSourceName.less";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { useI18n, useValidForm } from "hooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { AutoComplete } from "antd";
import { FatForm } from "components";

const DbSourceName = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const { vErrors, onAsyncValid } = useValidForm({
    valids: [
      {
        validKey: "options.dbSource.dsInfo.name",
        rules: [
          {
            required: true,
            message: i18n.text("block.dbSource.name.empty.error"),
          },
        ],
      },
    ],
  });
  const handleChange = (value: string) => {
    dispatch(
      onUpdateEditBlock({ path: "options.dbSource.dsInfo.name", value }),
    );
    onAsyncValid(["options.dbSource.dsInfo.name"]);
  };
  return (
    <DisplayBox className={styles.container}>
      <FatForm.Item
        label={
          <DisplayHighLight className={styles.nameLabel}>
            {i18n.text("block.dbSource.name")}
          </DisplayHighLight>
        }
        errors={vErrors("options.dbSource.dsInfo.name")}
        colon={false}
        validateFirst
      >
        <div className={styles.nameWrapper}>
          <AutoComplete
            style={{ flex: 1, width: "100%" }}
            value={currentBlock.options?.dbSource?.dsInfo?.name}
            onChange={(value) => handleChange(value)}
            placeholder={i18n.text("block.dbSource.name.placeholder")}
          />
        </div>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default DbSourceName;
