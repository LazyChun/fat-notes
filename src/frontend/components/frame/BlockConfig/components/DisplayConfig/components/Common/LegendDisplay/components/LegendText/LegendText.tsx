import React from "react";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import classNames from "classnames";
import { FatForm, ColorSelector, Tip, IconButton } from "components";
import { Space, Checkbox } from "antd";
import styles from "./LegendText.less";
import { IconType } from "enums";

// 图例文本
const LegendText = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  // 图例配置
  const legend = useAppSelector(
    (state) => state.blockEdit.currentBlock?.commonOptions?.legend
  );
  const handleChangeColor = (color: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.legend.textColor",
        value: color,
      })
    );
  };

  const handleChangeHide = (hide: boolean) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.legend.hideText",
        value: hide,
      })
    );
  };

  const handleChangeBold = (bold: boolean) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.legend.textBold",
        value: bold,
      })
    );
  };

  const handleChangeItalic = (italic: boolean) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.legend.textItalic",
        value: italic,
      })
    );
  };
  return (
    <DisplayBox className={classNames(styles.container)}>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.config.legend.text.title")}
          </DisplayHighLight>
        }
      >
        <Space size={32}>
          <Space>
            <ColorSelector
              value={legend?.textColor}
              type="text"
              hintText={i18n.text("block.config.legend.text.color.hint")}
              onSelect={(v) => handleChangeColor(v)}
            />
            <IconButton
              selected={legend?.textBold}
              iconType={IconType.BOLD}
              onClick={() => handleChangeBold(!legend?.textBold)}
            />
            <IconButton
              selected={legend?.textItalic}
              iconType={IconType.ITALIC}
              onClick={() => handleChangeItalic(!legend?.textItalic)}
            />
          </Space>
          <Checkbox
            checked={!!legend?.hideText}
            onChange={(e) => {
              const checked = e.target.checked;
              handleChangeHide(checked);
            }}
          >
            <DisplayHighLight>
              {i18n.text("block.config.legend.text.hide")}
            </DisplayHighLight>
          </Checkbox>
        </Space>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default LegendText;
