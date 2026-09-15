import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./RateDisplay.less";
import {
  DisplayCollapse,
  DisplayBox,
  DisplayHighLight,
  PanelDisplay,
  RelateLabelDisplay,
  VarNameInput,
} from "../Common";
import { ColorSelector, FatForm, IconSelector } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Input, InputNumber, Select, Switch } from "antd";

const SIZE_OPTIONS: {
  value: NonNullable<BlockOptions.Rate["size"]>;
  label: string;
}[] = [
  { value: "small", label: "Small" },
  { value: "middle", label: "Middle" },
  { value: "large", label: "Large" },
];

const RateDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector((state) => state.blockEdit.currentBlock);

  const rateConf = currentBlock?.options?.rate;
  const allowHalf = !!rateConf?.allowHalf;
  const countRaw = Number(rateConf?.count ?? 5);
  const count = Number.isFinite(countRaw) && countRaw > 0 ? countRaw : 5;

  const tooltipsText = useMemo(() => {
    return (rateConf?.tooltips || []).join("\n");
  }, [rateConf?.tooltips]);

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.input.config.basic")}>
        <FatForm>
          <VarNameInput baseKey={"rate"} />

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.formItemLabel")}
              </DisplayHighLight>
            }
          >
            <Input
              allowClear={true}
              value={rateConf?.formItemLabel || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.rate.formItemLabel",
                    value: e.target.value || undefined,
                  }),
                )
              }
            />
          </FatForm.Item>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.rate.config.allowHalf")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={allowHalf}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.rate.allowHalf",
                      value: checked,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.input.config.disabled")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!rateConf?.disabled}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.rate.disabled",
                      value: checked,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.rate.config.count")}
                </DisplayHighLight>
              }
            >
              <InputNumber
                min={1}
                max={20}
                style={{ width: 240 }}
                value={count}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.rate.count",
                      value: typeof v === "number" ? v : 5,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.rate.config.size")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={rateConf?.size || "middle"}
                options={SIZE_OPTIONS}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.rate.size",
                      value: v,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.defaultValue")}
              </DisplayHighLight>
            }
          >
            <InputNumber
              min={0}
              max={count}
              step={allowHalf ? 0.5 : 1}
              style={{ width: 240 }}
              value={
                typeof rateConf?.defaultValue === "number"
                  ? rateConf?.defaultValue
                  : undefined
              }
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.rate.defaultValue",
                    value: typeof v === "number" ? v : undefined,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.rate.config.character")}
              </DisplayHighLight>
            }
          >
            <IconSelector
              value={rateConf?.character || ""}
              placeholder={"⭐ / [icon]ICON_NAME"}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.rate.character",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.rate.config.tooltips")}
              </DisplayHighLight>
            }
          >
            <Input.TextArea
              allowClear={true}
              autoSize={{ minRows: 3, maxRows: 6 }}
              value={tooltipsText}
              placeholder={i18n.text("block.rate.config.tooltips.placeholder")}
              onChange={(e) => {
                const lines = (e.target.value || "")
                  .split(/\r?\n/g)
                  .map((v) => v.trim())
                  .filter(Boolean);
                dispatch(
                  onUpdateEditBlock({
                    path: "options.rate.tooltips",
                    value: lines.length ? lines : undefined,
                  }),
                );
              }}
            />
          </FatForm.Item>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.rate.config.activeColor")}
                </DisplayHighLight>
              }
            >
              <ColorSelector
                value={rateConf?.activeColor || "#faad14"}
                onSelect={(color) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.rate.activeColor",
                      value: color,
                    }),
                  )
                }
                type={"textBg"}
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.rate.config.inactiveColor")}
                </DisplayHighLight>
              }
            >
              <ColorSelector
                value={rateConf?.inactiveColor || "rgba(0, 0, 0, 0.06)"}
                onSelect={(color) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.rate.inactiveColor",
                      value: color,
                    }),
                  )
                }
                type={"textBg"}
              />
            </FatForm.Item>
          </DisplayBox>
        </FatForm>
      </DisplayCollapse>
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default RateDisplay;
