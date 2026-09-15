import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./DrawerDisplay.less";
import {
  DisplayBox,
  DisplayCollapse,
  DisplayHighLight,
  DrawerFooterDisplay,
  PanelDisplay,
} from "../Common";
import { useI18n } from "hooks";
import { FatForm, IconSelector } from "components";
import { Input, InputNumber, Select, Switch } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { ColorSelector } from "components";

const DrawerDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const drawerConf = currentBlock?.options?.drawer;

  const placementOptions = useMemo(() => {
    return (["top", "right", "bottom", "left"] as const).map((value) => ({
      value,
      label: i18n.text(`block.drawer.config.placement.${value}`),
    }));
  }, [i18n]);

  const handleUpdateSize = (raw: string) => {
    const v = String(raw || "").trim();
    if (!v) {
      dispatch(
        onUpdateEditBlock({
          path: "options.drawer.size",
          value: undefined,
        }),
      );
      return;
    }
    if (v === "default" || v === "large") {
      dispatch(
        onUpdateEditBlock({
          path: "options.drawer.size",
          value: v,
        }),
      );
      return;
    }
    const n = Number(v);
    dispatch(
      onUpdateEditBlock({
        path: "options.drawer.size",
        value: Number.isFinite(n) ? n : v,
      }),
    );
  };

  const sizeInputValue = useMemo(() => {
    if (drawerConf?.size === undefined || drawerConf?.size === null) {
      return "";
    }
    return String(drawerConf.size);
  }, [drawerConf?.size]);

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.drawer.config.basic")}>
        <FatForm style={{ marginTop: 16 }}>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.drawer.config.title")}
                </DisplayHighLight>
              }
            >
              <Input
                allowClear={true}
                style={{ width: 240 }}
                value={drawerConf?.title || ""}
                placeholder={i18n.text("block.drawer.config.title.placeholder")}
                onChange={(e) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.drawer.title",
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
                  {i18n.text("block.drawer.config.titleColor")}
                </DisplayHighLight>
              }
            >
              <ColorSelector
                type={"text"}
                allowClear={true}
                value={drawerConf?.titleColor}
                onSelect={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.drawer.titleColor",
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
                  {i18n.text("block.drawer.config.closeIcon")}
                </DisplayHighLight>
              }
            >
              <IconSelector
                value={drawerConf?.closeIcon}
                placeholder={i18n.text(
                  "block.drawer.config.closeIcon.placeholder",
                )}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.drawer.closeIcon",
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
                  {i18n.text("block.drawer.config.placement")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={drawerConf?.placement || "right"}
                options={placementOptions}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.drawer.placement",
                      value: v as NonNullable<BlockOptions.Drawer["placement"]>,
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
                  {i18n.text("block.drawer.config.size")}
                </DisplayHighLight>
              }
            >
              <Input
                allowClear={true}
                style={{ width: 240 }}
                value={sizeInputValue}
                placeholder={i18n.text("block.drawer.config.size.placeholder")}
                onChange={(e) => handleUpdateSize(e.target.value)}
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.drawer.config.resizable")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!drawerConf?.resizable}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.drawer.resizable",
                      value: checked,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          {!drawerConf?.resizable ? null : (
            <DisplayBox>
              <FatForm.Item
                label={
                  <DisplayHighLight>
                    {i18n.text("block.drawer.config.maxSize")}
                  </DisplayHighLight>
                }
              >
                <InputNumber
                  min={0}
                  style={{ width: 240 }}
                  value={drawerConf?.maxSize}
                  placeholder={i18n.text(
                    "block.drawer.config.maxSize.placeholder",
                  )}
                  onChange={(v) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.drawer.maxSize",
                        value: typeof v === "number" ? v : undefined,
                      }),
                    )
                  }
                />
              </FatForm.Item>
            </DisplayBox>
          )}

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.drawer.config.pushDistance")}
                </DisplayHighLight>
              }
            >
              <InputNumber
                min={0}
                style={{ width: 240 }}
                value={drawerConf?.pushDistance}
                placeholder={i18n.text(
                  "block.drawer.config.pushDistance.placeholder",
                )}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.drawer.pushDistance",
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
                  {i18n.text("block.drawer.config.closable")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={drawerConf?.closable !== false}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.drawer.closable",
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
                  {i18n.text("block.drawer.config.keyboard")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={drawerConf?.keyboard !== false}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.drawer.keyboard",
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
                  {i18n.text("block.drawer.config.mask")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={drawerConf?.mask !== false}
                onChange={(checked) => {
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.drawer.mask",
                      value: checked,
                    }),
                  );
                  if (!checked) {
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.drawer.maskClosable",
                        value: false,
                      }),
                    );
                  }
                }}
              />
            </FatForm.Item>
          </DisplayBox>

          {drawerConf?.mask !== false ? (
            <DisplayBox>
              <FatForm.Item
                label={
                  <DisplayHighLight>
                    {i18n.text("block.drawer.config.maskClosable")}
                  </DisplayHighLight>
                }
              >
                <Switch
                  checked={drawerConf?.maskClosable !== false}
                  onChange={(checked) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.drawer.maskClosable",
                        value: checked,
                      }),
                    )
                  }
                />
              </FatForm.Item>
            </DisplayBox>
          ) : null}
        </FatForm>
      </DisplayCollapse>

      <DisplayCollapse title={i18n.text("block.drawer.config.footer")}>
        <FatForm style={{ marginTop: 16 }}>
          <DrawerFooterDisplay />
        </FatForm>
      </DisplayCollapse>

      <PanelDisplay />
    </div>
  );
};

export default DrawerDisplay;
