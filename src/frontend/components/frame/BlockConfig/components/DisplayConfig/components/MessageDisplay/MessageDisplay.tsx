import React from "react";
import classNames from "classnames";
import styles from "./MessageDisplay.less";
import {
  DisplayBox,
  DisplayCollapse,
  DisplayHighLight,
  PanelDisplay,
} from "../Common";
import { FatForm, IconSelector } from "components";
import { Input, InputNumber, Select, Switch } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const MessageDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const conf = currentBlock?.options?.message;

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.message.config.basic")}>
        <FatForm style={{ marginTop: 16 }}>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.message.config.type")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                options={[
                  {
                    value: "success",
                    label: i18n.text("block.message.option.type.success"),
                  },
                  {
                    value: "info",
                    label: i18n.text("block.message.option.type.info"),
                  },
                  {
                    value: "warning",
                    label: i18n.text("block.message.option.type.warning"),
                  },
                  {
                    value: "error",
                    label: i18n.text("block.message.option.type.error"),
                  },
                  {
                    value: "loading",
                    label: i18n.text("block.message.option.type.loading"),
                  },
                ]}
                value={conf?.type || "info"}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.message.type",
                      value: v,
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
                  {i18n.text("block.message.config.contentType")}
                </DisplayHighLight>
              }
            >
              <Select
                options={[
                  {
                    value: "text",
                    label: i18n.text("block.message.option.contentType.text"),
                  },
                  {
                    value: "itemsBox",
                    label: i18n.text(
                      "block.message.option.contentType.itemsBox",
                    ),
                  },
                ]}
                value={conf?.contentType || "text"}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.message.contentType",
                      value: v,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          {(conf?.contentType || "text") === "text" ? (
            <DisplayBox>
              <FatForm.Item
                label={
                  <DisplayHighLight>
                    {i18n.text("block.message.config.content")}
                  </DisplayHighLight>
                }
              >
                <Input
                  allowClear={true}
                  value={conf?.content || ""}
                  placeholder={i18n.text(
                    "block.message.config.content.placeholder",
                  )}
                  onChange={(e) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.message.content",
                        value: e.target.value || undefined,
                      }),
                    )
                  }
                />
              </FatForm.Item>
            </DisplayBox>
          ) : null}

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.message.config.duration")}
                </DisplayHighLight>
              }
            >
              <InputNumber
                min={0}
                value={
                  typeof conf?.duration === "number" ? conf.duration : 2000
                }
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.message.duration",
                      value: typeof v === "number" ? v : 2000,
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
                  {i18n.text("block.message.config.pauseOnHover")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={conf?.pauseOnHover !== false}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.message.pauseOnHover",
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
                  {i18n.text("block.message.config.icon")}
                </DisplayHighLight>
              }
            >
              <IconSelector
                value={conf?.icon}
                placeholder={i18n.text(
                  "block.message.config.icon.placeholder",
                )}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.message.icon",
                      value: v || undefined,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>
        </FatForm>
      </DisplayCollapse>
      <PanelDisplay />
    </div>
  );
};

export default MessageDisplay;
