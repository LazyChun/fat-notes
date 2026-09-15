import React from "react";
import classNames from "classnames";
import styles from "./QrcodeDisplay.less";
import {
  DisplayBox,
  DisplayCollapse,
  DisplayHighLight,
  PanelDisplay,
  RelateLabelDisplay,
  BlockName,
} from "../Common";
import { ColorSelector, FatForm, IconSelector } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Input, InputNumber, Select, Space } from "antd";

const QrcodeDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const conf = currentBlock?.options?.qrcode;

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.input.config.basic")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.qrcode.config.value")}
              </DisplayHighLight>
            }
          >
            <Input.TextArea
              autoSize={{ minRows: 2, maxRows: 6 }}
              value={conf?.value || ""}
              placeholder={i18n.text("block.qrcode.config.value.placeholder")}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.qrcode.value",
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
                  {i18n.text("block.qrcode.config.renderType")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={conf?.renderType || "canvas"}
                options={[
                  {
                    value: "canvas",
                    label: i18n.text("block.qrcode.config.renderType.canvas"),
                  },
                  {
                    value: "svg",
                    label: i18n.text("block.qrcode.config.renderType.svg"),
                  },
                ]}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.qrcode.renderType",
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
                {i18n.text("block.qrcode.config.icon")}
              </DisplayHighLight>
            }
          >
            <IconSelector
              value={conf?.icon || ""}
              onlyCustom={true}
              placeholder={i18n.text("block.qrcode.config.icon.placeholder")}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.qrcode.icon",
                    value: v || "",
                  }),
                )
              }
            />
          </FatForm.Item>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.qrcode.config.iconSize")}
                </DisplayHighLight>
              }
            >
              <InputNumber
                style={{ width: 240 }}
                min={0}
                value={conf?.iconSize}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.qrcode.iconSize",
                      value: typeof v === "number" ? v : undefined,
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
                  {i18n.text("block.qrcode.config.size")}
                </DisplayHighLight>
              }
            >
              <InputNumber
                style={{ width: 240 }}
                min={0}
                value={conf?.size}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.qrcode.size",
                      value: typeof v === "number" ? v : undefined,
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
                  {i18n.text("block.qrcode.config.color")}
                </DisplayHighLight>
              }
            >
              <Space>
                <ColorSelector
                  value={conf?.color || "#000000"}
                  onSelect={(v) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.qrcode.color",
                        value: v || undefined,
                      }),
                    )
                  }
                  allowClear={true}
                  type={"text"}
                />
              </Space>
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.qrcode.config.backgroundColor")}
                </DisplayHighLight>
              }
            >
              <Space>
                <ColorSelector
                  value={conf?.backgroundColor || "#ffffff"}
                  onSelect={(v) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.qrcode.backgroundColor",
                        value: v || undefined,
                      }),
                    )
                  }
                  allowClear={true}
                  type={"textBg"}
                />
              </Space>
            </FatForm.Item>
          </DisplayBox>
        </FatForm>
      </DisplayCollapse>

      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default QrcodeDisplay;
