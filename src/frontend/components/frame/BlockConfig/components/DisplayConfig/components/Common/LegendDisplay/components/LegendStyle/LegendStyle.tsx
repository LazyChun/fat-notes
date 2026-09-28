import React from "react";
import { useI18n } from "hooks";
import classNames from "classnames";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import styles from "./LegendStyle.less";
import { Form, Radio } from "antd";

const LegendStyle = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  // 背景色
  const style = useAppSelector(
    (state) => state.blockEdit.currentBlock?.commonOptions?.legend?.style
  );
  // 更新背景色
  const handleChangeStyle = (style: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.legend.style",
        value: style,
      })
    );
  };

  return (
    <DisplayBox className={classNames(styles.container)}>
      <Form.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.config.legend.style")}
          </DisplayHighLight>
        }
        colon={false}
      >
        <Radio.Group
          onChange={(e) => handleChangeStyle(e.target.value)}
          value={style}
        >
          <Radio.Button value={"list"}>
            <DisplayHighLight>
              {i18n.text("block.config.legend.style.list")}
            </DisplayHighLight>
          </Radio.Button>
          <Radio.Button value={"table"}>
            <DisplayHighLight>
              {i18n.text("block.config.legend.style.table")}
            </DisplayHighLight>
          </Radio.Button>
        </Radio.Group>
      </Form.Item>
    </DisplayBox>
  );
};

export default LegendStyle;
