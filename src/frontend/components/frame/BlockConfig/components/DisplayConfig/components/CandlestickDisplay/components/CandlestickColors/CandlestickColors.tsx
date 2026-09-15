/*
 * K线图颜色与数据缩放配置
 */
import React from "react";
import { Space, Switch } from "antd";
import { useI18n } from "hooks";
import { FatForm, ColorSelector } from "components";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { DisplayCollapse, DisplayBox, DisplayHighLight } from "../../../Common";
import styles from "./CandlestickColors.less";

type ColorKey = "upColor" | "upBorderColor" | "downColor" | "downBorderColor";

interface ColorItem {
  key: ColorKey;
  labelKey: string;
}

const COLORS: ColorItem[] = [
  { key: "upColor", labelKey: "block.candlestick.display.color.up" },
  {
    key: "upBorderColor",
    labelKey: "block.candlestick.display.color.upBorder",
  },
  { key: "downColor", labelKey: "block.candlestick.display.color.down" },
  {
    key: "downBorderColor",
    labelKey: "block.candlestick.display.color.downBorder",
  },
];

// K线图颜色配置
const CandlestickColors = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const candlestick = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.candlestick,
  );

  const handleChangeColor = (key: ColorKey, value?: string) => {
    dispatch(
      onUpdateEditBlock({
        path: `options.candlestick.${key}`,
        value,
      }),
    );
  };

  const handleChangeDataZoom = (checked: boolean) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.candlestick.showDataZoom",
        value: checked,
      }),
    );
  };

  return (
    <DisplayCollapse
      title={i18n.text("block.candlestick.display.color.title")}
    >
      <FatForm>
        <div className={styles.content}>
          {COLORS.map((item) => (
            <DisplayBox key={item.key}>
              <FatForm.Item
                label={
                  <DisplayHighLight>
                    {i18n.text(item.labelKey)}
                  </DisplayHighLight>
                }
              >
                <Space>
                  <ColorSelector
                    value={candlestick?.[item.key]}
                    onSelect={(v) => handleChangeColor(item.key, v)}
                    type={"textBg"}
                  />
                </Space>
              </FatForm.Item>
            </DisplayBox>
          ))}
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.candlestick.display.showLine")}
                </DisplayHighLight>
              }
            >
              <Space>
                <Switch
                  checked={candlestick?.showLine !== false}
                  onChange={(v) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.candlestick.showLine",
                        value: v,
                      }),
                    )
                  }
                />
                <ColorSelector
                  value={candlestick?.lineColor}
                  onSelect={(v) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.candlestick.lineColor",
                        value: v,
                      }),
                    )
                  }
                  type={"textBg"}
                />
              </Space>
            </FatForm.Item>
          </DisplayBox>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.candlestick.display.showDataZoom")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!candlestick?.showDataZoom}
                onChange={handleChangeDataZoom}
              />
            </FatForm.Item>
          </DisplayBox>
        </div>
      </FatForm>
    </DisplayCollapse>
  );
};

export default CandlestickColors;
