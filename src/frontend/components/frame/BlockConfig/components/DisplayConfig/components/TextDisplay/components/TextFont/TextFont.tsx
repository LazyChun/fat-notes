import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./TextFont.less";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { Form, AutoComplete, Space, AutoCompleteProps } from "antd";
import { useI18n } from "hooks";
import { ColorSelector, IconButton, HighLightText } from "components";
import { IconType } from "enums";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { trim } from "lodash";

const DEFAULT_OPTIONS: AutoCompleteProps["options"] = [
  {
    value: "88",
  },
  {
    value: "72",
  },
  {
    value: "56",
  },
  {
    value: "36",
  },
  {
    value: "24",
  },
  {
    value: "16",
  },
  {
    value: "12",
  },
];

const TextFont = () => {
  const i18n = useI18n();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock
  );
  const dispatch = useAppDispatch();
  const textProperty = currentBlock?.options?.text;
  const sizeValue = textProperty?.fontSize || "";
  const bold = textProperty?.bold;
  const italic = textProperty?.italic;
  const fontColor = textProperty?.fontColor;
  const handleChangeFontSize = (size?: number) => {
    dispatch(
      onUpdateEditBlock({ path: "options.text.fontSize", value: size })
    );
  };

  // 修改字体bold
  const handleChangeBold = (bold: boolean) => {
    dispatch(onUpdateEditBlock({ path: "options.text.bold", value: bold }));
  };

  // 修改字体italic
  const handleChangeItalic = (italic: boolean) => {
    dispatch(
      onUpdateEditBlock({ path: "options.text.italic", value: italic })
    );
  };

  // 修改字体颜色
  const handleChangeColor = (color: string) => {
    dispatch(
      onUpdateEditBlock({ path: "options.text.fontColor", value: color })
    );
  };

  // 过滤后的选项
  const options = useMemo(() => {
    return DEFAULT_OPTIONS.filter(
      (item) =>
        String(item.value)
          .toLowerCase()
          .indexOf(trim(String(sizeValue).toLowerCase())) >= 0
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
            {i18n.text("block.text.config.display.font")}
          </DisplayHighLight>
        }
        colon={false}
      >
        <Space size={16}>
          <AutoComplete
            placeholder={i18n.text(
              "block.text.config.display.font.placeholder"
            )}
            onChange={(e) => {
              handleChangeFontSize(Number(e));
            }}
            value={sizeValue}
            options={options}
            allowClear={true}
            style={{ width: 160 }}
          />
          <IconButton
            selected={bold}
            iconType={IconType.BOLD}
            onClick={() => handleChangeBold(!bold)}
          />
          <IconButton
            selected={italic}
            iconType={IconType.ITALIC}
            onClick={() => handleChangeItalic(!italic)}
          />
          <ColorSelector
            onSelect={(color) => handleChangeColor(color)}
            type="text"
            value={fontColor}
          />
        </Space>
      </Form.Item>
    </DisplayBox>
  );
};

export default TextFont;
