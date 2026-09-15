import React from "react";
import classNames from "classnames";
import styles from "./MarkdownOptions.less";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { Form, InputNumber, Space, Switch } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const MarkdownOptions = () => {
  const i18n = useI18n();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const dispatch = useAppDispatch();
  const mdProperty = currentBlock?.options?.markdown;

  return (
    <DisplayBox className={classNames(styles.container)}>
      <Space orientation="vertical" style={{ width: "100%" }} size={8}>
        <Form.Item
          label={
            <DisplayHighLight>
              {i18n.text("block.markdown.config.display.lineHeight")}
            </DisplayHighLight>
          }
          colon={false}
        >
          <InputNumber
            min={1}
            step={0.1}
            value={mdProperty?.lineHeight}
            onChange={(v) =>
              dispatch(
                onUpdateEditBlock({
                  path: "options.markdown.lineHeight",
                  value: v || undefined,
                }),
              )
            }
            style={{ width: 160 }}
          />
        </Form.Item>
        <Form.Item
          label={
            <DisplayHighLight>
              {i18n.text("block.markdown.config.display.scroll")}
            </DisplayHighLight>
          }
          colon={false}
        >
          <Switch
            checked={mdProperty?.scroll}
            onChange={(checked) =>
              dispatch(
                onUpdateEditBlock({
                  path: "options.markdown.scroll",
                  value: checked,
                }),
              )
            }
          />
        </Form.Item>
        <Form.Item
          label={
            <DisplayHighLight>
              {i18n.text("block.markdown.config.display.openLinksInNewTab")}
            </DisplayHighLight>
          }
          colon={false}
        >
          <Switch
            checked={mdProperty?.openLinksInNewTab}
            onChange={(checked) =>
              dispatch(
                onUpdateEditBlock({
                  path: "options.markdown.openLinksInNewTab",
                  value: checked,
                }),
              )
            }
          />
        </Form.Item>
      </Space>
    </DisplayBox>
  );
};

export default MarkdownOptions;
