import React from "react";
import classNames from "classnames";
import styles from "./BoxPadding.less";
import { Form, Space, InputNumber } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { DisplayBox, DisplayHighLight } from "../../Common";
import { useI18n } from "hooks";
import { get } from "lodash";
interface BoxPaddingProps {
  paddingPath: string;
  title?: string;
}

const BoxPadding = (props: BoxPaddingProps) => {
  const { paddingPath, title } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const options = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options
  );
  const padding = get(options, paddingPath);
  const handleUpdatePadding = (key: string, value: number) => {
    dispatch(
      onUpdateEditBlock({ path: `options.${paddingPath}.` + key, value })
    );
  };
  return (
    <DisplayBox className={classNames(styles.container)}>
      <Form.Item
        label={
          <DisplayHighLight>
            {title || i18n.text("common.block.display.panel.padding.title")}
          </DisplayHighLight>
        }
        colon={false}
      >
        <Space.Compact className={classNames(styles.inputsWrap)}>
          <InputNumber
            //size={"small"}
            min={0}
            onChange={(value) => handleUpdatePadding("all", value)}
            value={padding?.all}
            style={{ borderRadius: 2 }}
            placeholder={i18n.text("common.position.all")}
          />
          <InputNumber
            min={0}
            //size={"small"}
            value={padding?.top}
            style={{ width: 50 }}
            onChange={(value) => handleUpdatePadding("top", value)}
            controls={false}
            placeholder={i18n.text("common.position.top")}
          />
          <InputNumber
            min={0}
            //size={"small"}
            value={padding?.right}
            controls={false}
            onChange={(value) => handleUpdatePadding("right", value)}
            style={{ width: 50 }}
            placeholder={i18n.text("common.position.right")}
          />
          <InputNumber
            min={0}
            //size={"small"}
            value={padding?.bottom}
            controls={false}
            onChange={(value) => handleUpdatePadding("bottom", value)}
            style={{ width: 50 }}
            placeholder={i18n.text("common.position.bottom")}
          />
          <InputNumber
            min={0}
            // size={"small"}
            controls={false}
            style={{ width: 50 }}
            onChange={(value) => handleUpdatePadding("left", value)}
            value={padding?.left}
            placeholder={i18n.text("common.position.left")}
          />
          <DisplayHighLight className={classNames(styles.unit)}>
            px
          </DisplayHighLight>
        </Space.Compact>
      </Form.Item>
    </DisplayBox>
  );
};

export default BoxPadding;
