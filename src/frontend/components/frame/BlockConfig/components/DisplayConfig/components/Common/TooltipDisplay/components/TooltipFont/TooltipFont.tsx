import React, { useMemo } from "react";
import classNames from "classnames";
import { FatForm, ColorSelector, IconButton } from "components";
import { useI18n } from "hooks";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { useAppDispatch, useAppSelector } from "reducers/store";
import styles from "./TooltipFont.less";
import { Select, Space } from "antd";
import { font } from "utils";
import { IconType } from "enums";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { When } from "react-if";

const TooltipFont = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const tooltip = useAppSelector(
    (state) => state.blockEdit.currentBlock?.commonOptions?.tooltip
  );
  const options = useMemo(() => {
    return font.getFontOptions(i18n.text);
  }, [i18n.locale]);
  // 更新font值
  const hanldeUpdate = (
    key: keyof Block.ChartTooltip,
    value: boolean | string
  ) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.tooltip." + key,
        value: value,
      })
    );
  };
  return (
    <DisplayBox className={classNames(styles.container)}>
      <FatForm.Item
        label={
          <DisplayHighLight>{i18n.text("common.font.active")}</DisplayHighLight>
        }
      >
        <Space>
          <DisplayHighLight text={i18n.text("common.font.placeholder")}>
            <Select
              placeholder={i18n.text("common.font.placeholder")}
              style={{ minWidth: 98 }}
              value={tooltip?.activeFontFamily}
              allowClear
              onSelect={(v) => hanldeUpdate("activeFontFamily", v)}
              onClear={() => hanldeUpdate("activeFontFamily", undefined)}
            >
              {options.map((item, index) => {
                return (
                  <Select.Option key={index} value={item.value}>
                    <DisplayHighLight>{item.label}</DisplayHighLight>
                  </Select.Option>
                );
              })}
            </Select>
          </DisplayHighLight>
          <IconButton
            selected={tooltip?.activeBold}
            iconType={IconType.BOLD}
            onClick={() => hanldeUpdate("activeBold", !tooltip?.activeBold)}
          />
          <IconButton
            selected={tooltip?.activeItalic}
            iconType={IconType.ITALIC}
            onClick={() => hanldeUpdate("activeItalic", !tooltip?.activeItalic)}
          />
          <ColorSelector
            value={tooltip?.activeColor}
            onSelect={(v) => hanldeUpdate("activeColor", v)}
            recommend="tooltip.activeFont"
          />
        </Space>
      </FatForm.Item>
      <When condition={tooltip?.type === "all"}>
        <FatForm.Item
          label={
            <DisplayHighLight text={i18n.text("common.font.placeholder")}>
              {i18n.text("common.font.normal")}
            </DisplayHighLight>
          }
        >
          <Space>
            <DisplayHighLight text={i18n.text("common.font.placeholder")}>
              <Select
                placeholder={i18n.text("common.font.placeholder")}
                style={{ minWidth: 98 }}
                value={tooltip?.fontFamily}
                onSelect={(v) => hanldeUpdate("fontFamily", v)}
              >
                {options.map((item, index) => {
                  return (
                    <Select.Option key={index} value={item.value}>
                      <DisplayHighLight>{item.label}</DisplayHighLight>
                    </Select.Option>
                  );
                })}
              </Select>
            </DisplayHighLight>
            <IconButton
              selected={tooltip?.bold}
              iconType={IconType.BOLD}
              onClick={() => hanldeUpdate("bold", !tooltip?.bold)}
            />
            <IconButton
              selected={tooltip?.italic}
              iconType={IconType.ITALIC}
              onClick={() => hanldeUpdate("italic", !tooltip?.italic)}
            />
            <ColorSelector
              value={tooltip?.color}
              onSelect={(v) => hanldeUpdate("color", v)}
              recommend="tooltip.font"
            />
          </Space>
        </FatForm.Item>
      </When>
    </DisplayBox>
  );
};

export default TooltipFont;
