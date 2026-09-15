import React from "react";
import classNames from "classnames";
import styles from "./NotificationDisplay.less";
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

const NotificationDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const conf = currentBlock?.options?.notification;

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.notification.config.basic")}>
        <FatForm style={{ marginTop: 16 }}>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.notification.config.type")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                options={[
                  {
                    value: "success",
                    label: i18n.text("block.notification.option.type.success"),
                  },
                  {
                    value: "info",
                    label: i18n.text("block.notification.option.type.info"),
                  },
                  {
                    value: "warning",
                    label: i18n.text("block.notification.option.type.warning"),
                  },
                  {
                    value: "error",
                    label: i18n.text("block.notification.option.type.error"),
                  },
                ]}
                value={conf?.type || "info"}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.notification.type",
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
                  {i18n.text("block.notification.config.title")}
                </DisplayHighLight>
              }
            >
              <Input
                allowClear={true}
                value={conf?.title || ""}
                placeholder={i18n.text(
                  "block.notification.config.title.placeholder",
                )}
                onChange={(e) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.notification.title",
                      value: e.target.value || undefined,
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
                  {i18n.text("block.notification.config.descriptionType")}
                </DisplayHighLight>
              }
            >
              <Select
                options={[
                  {
                    value: "text",
                    label: i18n.text(
                      "block.notification.option.descriptionType.text",
                    ),
                  },
                  {
                    value: "itemsBox",
                    label: i18n.text(
                      "block.notification.option.descriptionType.itemsBox",
                    ),
                  },
                ]}
                value={conf?.descriptionType || "text"}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.notification.descriptionType",
                      value: v,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          {(conf?.descriptionType || "text") === "text" ? (
            <DisplayBox>
              <FatForm.Item
                label={
                  <DisplayHighLight>
                    {i18n.text("block.notification.config.description")}
                  </DisplayHighLight>
                }
              >
                <Input
                  allowClear={true}
                  value={conf?.description || ""}
                  placeholder={i18n.text(
                    "block.notification.config.description.placeholder",
                  )}
                  onChange={(e) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.notification.description",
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
                  {i18n.text("block.notification.config.placement")}
                </DisplayHighLight>
              }
            >
              <Select
                options={[
                  {
                    value: "top",
                    label: i18n.text(
                      "block.notification.option.placement.top",
                    ),
                  },
                  {
                    value: "topLeft",
                    label: i18n.text(
                      "block.notification.option.placement.topLeft",
                    ),
                  },
                  {
                    value: "topRight",
                    label: i18n.text(
                      "block.notification.option.placement.topRight",
                    ),
                  },
                  {
                    value: "bottom",
                    label: i18n.text(
                      "block.notification.option.placement.bottom",
                    ),
                  },
                  {
                    value: "bottomLeft",
                    label: i18n.text(
                      "block.notification.option.placement.bottomLeft",
                    ),
                  },
                  {
                    value: "bottomRight",
                    label: i18n.text(
                      "block.notification.option.placement.bottomRight",
                    ),
                  },
                ]}
                value={conf?.placement || "topRight"}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.notification.placement",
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
                  {i18n.text("block.notification.config.duration")}
                </DisplayHighLight>
              }
            >
              <InputNumber
                min={0}
                style={{ width: 240 }}
                value={
                  typeof conf?.duration === "number"
                    ? conf.duration
                    : conf?.duration === false
                      ? 0
                      : 4500
                }
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.notification.duration",
                      value: typeof v === "number" ? v : 4500,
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
                  {i18n.text("block.notification.config.closable")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={conf?.closable !== false}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.notification.closable",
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
                  {i18n.text("block.notification.config.showProgress")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!conf?.showProgress}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.notification.showProgress",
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
                  {i18n.text("block.notification.config.pauseOnHover")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={conf?.pauseOnHover !== false}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.notification.pauseOnHover",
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
                  {i18n.text("block.notification.config.icon")}
                </DisplayHighLight>
              }
            >
              <IconSelector
                value={conf?.icon}
                placeholder={i18n.text(
                  "block.notification.config.icon.placeholder",
                )}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.notification.icon",
                      value: v || undefined,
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
                  {i18n.text("block.notification.config.closeIcon")}
                </DisplayHighLight>
              }
            >
              <IconSelector
                value={conf?.closeIcon}
                placeholder={i18n.text(
                  "block.notification.config.closeIcon.placeholder",
                )}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.notification.closeIcon",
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

export default NotificationDisplay;
