import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./MarkdownFont.less";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import type { AutoCompleteProps } from "antd";
import { AutoComplete, Form, Space } from "antd";
import { useI18n } from "hooks";
import { ColorSelector, HighLightText, IconButton } from "components";
import { IconType } from "enums";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { trim } from "lodash";

const DEFAULT_OPTIONS: AutoCompleteProps["options"] = [
  { value: "88" },
  { value: "72" },
  { value: "56" },
  { value: "36" },
  { value: "24" },
  { value: "16" },
  { value: "12" },
];

const MarkdownFont = () => {
  const i18n = useI18n();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const dispatch = useAppDispatch();
  const mdProperty = currentBlock?.options?.markdown;

  const sizeValue = mdProperty?.fontSize || "";
  const bold = mdProperty?.bold;
  const italic = mdProperty?.italic;
  const fontColor = mdProperty?.fontColor;

  const options = useMemo(() => {
    return DEFAULT_OPTIONS.filter(
      (item) =>
        String(item.value)
          .toLowerCase()
          .indexOf(trim(String(sizeValue).toLowerCase())) >= 0,
    ).map((item) => {
      return {
        value: item.value,
        label: (
          <HighLightText searchText={String(sizeValue)}>
            {String(item.value)}
          </HighLightText>
        ),
      };
    });
  }, [sizeValue]);

  return (
    <DisplayBox className={classNames(styles.container)}>
      <Form.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.markdown.config.display.font")}
          </DisplayHighLight>
        }
        colon={false}
      >
        <Space size={16}>
          <AutoComplete
            placeholder={i18n.text(
              "block.markdown.config.display.font.placeholder",
            )}
            onChange={(e) => {
              const v = Number(e);
              dispatch(
                onUpdateEditBlock({
                  path: "options.markdown.fontSize",
                  value: Number.isFinite(v) ? v : undefined,
                }),
              );
            }}
            value={sizeValue}
            options={options}
            allowClear={true}
            style={{ width: 160 }}
          />
          <IconButton
            selected={bold}
            iconType={IconType.BOLD}
            onClick={() =>
              dispatch(
                onUpdateEditBlock({
                  path: "options.markdown.bold",
                  value: !bold,
                }),
              )
            }
          />
          <IconButton
            selected={italic}
            iconType={IconType.ITALIC}
            onClick={() =>
              dispatch(
                onUpdateEditBlock({
                  path: "options.markdown.italic",
                  value: !italic,
                }),
              )
            }
          />
          <ColorSelector
            onSelect={(color) =>
              dispatch(
                onUpdateEditBlock({
                  path: "options.markdown.fontColor",
                  value: color,
                }),
              )
            }
            type="text"
            value={fontColor}
          />
        </Space>
      </Form.Item>
    </DisplayBox>
  );
};

export default MarkdownFont;
