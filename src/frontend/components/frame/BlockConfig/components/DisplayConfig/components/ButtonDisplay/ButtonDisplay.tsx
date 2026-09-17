import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./ButtonDisplay.less";
import {
  DisplayCollapse,
  DisplayBox,
  DisplayHighLight,
  PanelDisplay,
  RelateLabelDisplay,
  VarNameInput,
} from "../Common";
import { FatForm, IconSelector } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Input, Select, Switch, InputNumber } from "antd";

// const TYPE_OPTIONS: {
//   value: NonNullable<BlockOptions.Button["buttonType"]>;
//   label: string;
// }[] = [
//   { value: "default", label: "Default" },
//   { value: "primary", label: "Primary" },
//   { value: "dashed", label: "Dashed" },
//   { value: "link", label: "Link" },
//   { value: "text", label: "Text" },
// ];

const COLOR_OPTIONS: {
  value: NonNullable<BlockOptions.Button["color"]>;
  label: string;
}[] = [
  { value: "default", label: "Default" },
  { value: "primary", label: "Primary" },
  { value: "danger", label: "Danger" },
  { value: "blue", label: "Blue" },
  { value: "purple", label: "Purple" },
  { value: "cyan", label: "Cyan" },
  { value: "green", label: "Green" },
  { value: "magenta", label: "Magenta" },
  { value: "pink", label: "Pink" },
  { value: "red", label: "Red" },
  { value: "orange", label: "Orange" },
  { value: "yellow", label: "Yellow" },
  { value: "volcano", label: "Volcano" },
  { value: "geekblue", label: "Geekblue" },
  { value: "lime", label: "Lime" },
  { value: "gold", label: "Gold" },
];

const VARIANT_OPTIONS: {
  value: NonNullable<BlockOptions.Button["variant"]>;
  label: string;
}[] = [
  { value: "outlined", label: "Outlined" },
  { value: "dashed", label: "Dashed" },
  { value: "solid", label: "Solid" },
  { value: "filled", label: "Filled" },
  { value: "text", label: "Text" },
  { value: "link", label: "Link" },
];

const SIZE_OPTIONS: {
  value: NonNullable<BlockOptions.Button["size"]>;
  label: string;
}[] = [
  { value: "large", label: "Large" },
  { value: "middle", label: "Middle" },
  { value: "small", label: "Small" },
];

const SHAPE_OPTIONS: {
  value: NonNullable<BlockOptions.Button["shape"]>;
  label: string;
}[] = [
  { value: "default", label: "Default" },
  { value: "round", label: "Round" },
  { value: "circle", label: "Circle" },
];

const ICON_PLACEMENT_OPTIONS: {
  value: NonNullable<BlockOptions.Button["iconPlacement"]>;
  label: string;
}[] = [
  { value: "start", label: "Start" },
  { value: "end", label: "End" },
];

const HTML_TYPE_OPTIONS: {
  value: NonNullable<BlockOptions.Button["htmlType"]>;
  label: string;
}[] = [
  { value: "button", label: "button" },
  { value: "submit", label: "submit" },
  { value: "reset", label: "reset" },
];

const normalizeLoading = (raw: BlockOptions.Button["loading"]) => {
  if (raw === true) {
    return { enabled: true, delay: undefined as number | undefined, icon: "" };
  }
  if (typeof raw === "object" && raw) {
    return {
      enabled: true,
      delay: typeof raw.delay === "number" ? raw.delay : undefined,
      icon: String(raw.icon || ""),
    };
  }
  return { enabled: false, delay: undefined as number | undefined, icon: "" };
};

const ButtonDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );

  const buttonConf = currentBlock?.options?.button;

  const loadingState = useMemo(() => {
    return normalizeLoading(buttonConf?.loading);
  }, [buttonConf?.loading]);

  const update = (key: string, value: unknown) => {
    dispatch(
      onUpdateEditBlock({
        path: `options.button.${key}`,
        value,
      }),
    );
  };
  const updateMulti = (next: Record<string, unknown>) => {
    Object.entries(next).forEach(([key, value]) => {
      update(key, value);
    });
  };

  const updateLoading = (next: {
    enabled: boolean;
    delay?: number;
    icon?: string;
  }) => {
    if (!next.enabled) {
      update("loading", false);
      return;
    }
    const icon = String(next.icon || "").trim();
    const delay =
      typeof next.delay === "number" && Number.isFinite(next.delay)
        ? next.delay
        : undefined;

    const obj: BlockOptions.ButtonLoadingConfig = {
      ...(delay == null ? {} : { delay }),
      ...(icon ? { icon } : {}),
    };
    if (Object.keys(obj).length === 0) {
      update("loading", true);
      return;
    }
    update("loading", obj);
  };

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.button.config.basic")}>
        <FatForm>
          <VarNameInput baseKey={"button"} />

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.button.config.text")}
                </DisplayHighLight>
              }
            >
              <Input
                allowClear={true}
                value={buttonConf?.text || ""}
                onChange={(e) => {
                  const val = e.target.value || undefined;
                  update("text", val);
                  dispatch(
                    onUpdateEditBlock({
                      path: "name",
                      value: val,
                    }),
                  );
                }}
              />
            </FatForm.Item>
          </DisplayBox>

          {/* <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.button.config.type")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={buttonConf?.buttonType || "default"}
                options={TYPE_OPTIONS}
                onChange={(v) => update("buttonType", v)}
              />
            </FatForm.Item>
          </DisplayBox> */}

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.button.config.color")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={buttonConf?.color || "default"}
                options={COLOR_OPTIONS}
                onChange={(v) => {
                  if (!v || v === "default") {
                    update("color", undefined);
                    return;
                  }
                  updateMulti({
                    color: v,
                    variant: buttonConf?.variant || "outlined",
                  });
                }}
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.button.config.variant")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={buttonConf?.variant || "outlined"}
                options={VARIANT_OPTIONS}
                onChange={(v) => {
                  if (!v) {
                    update("variant", undefined);
                    return;
                  }
                  update("variant", v);
                }}
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.button.config.size")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={buttonConf?.size || "middle"}
                options={SIZE_OPTIONS}
                onChange={(v) => update("size", v)}
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.button.config.shape")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={buttonConf?.shape || "default"}
                options={SHAPE_OPTIONS}
                onChange={(v) => update("shape", v)}
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.button.config.icon")}
                </DisplayHighLight>
              }
            >
              <IconSelector
                value={buttonConf?.icon || ""}
                placeholder={i18n.text("block.button.config.icon.placeholder")}
                onChange={(v) => update("icon", v || undefined)}
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.button.config.iconPlacement")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={buttonConf?.iconPlacement || "start"}
                options={ICON_PLACEMENT_OPTIONS}
                onChange={(v) => update("iconPlacement", v)}
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.button.config.htmlType")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={buttonConf?.htmlType || "button"}
                options={HTML_TYPE_OPTIONS}
                onChange={(v) => update("htmlType", v)}
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.button.config.autoInsertSpace")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!buttonConf?.autoInsertSpace}
                onChange={(checked) => update("autoInsertSpace", checked)}
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.button.config.block")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!buttonConf?.block}
                onChange={(checked) => update("block", checked)}
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.button.config.danger")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!buttonConf?.danger}
                onChange={(checked) => update("danger", checked)}
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.button.config.disabled")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!buttonConf?.disabled}
                onChange={(checked) => update("disabled", checked)}
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.button.config.ghost")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!buttonConf?.ghost}
                onChange={(checked) => update("ghost", checked)}
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.button.config.loading")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={loadingState.enabled}
                onChange={(checked) =>
                  updateLoading({ ...loadingState, enabled: checked })
                }
              />
            </FatForm.Item>
          </DisplayBox>

          {loadingState.enabled ? (
            <>
              <DisplayBox>
                <FatForm.Item
                  label={
                    <DisplayHighLight>
                      {i18n.text("block.button.config.loading.delay")}
                    </DisplayHighLight>
                  }
                >
                  <InputNumber
                    style={{ width: 240 }}
                    min={0}
                    value={loadingState.delay}
                    onChange={(v) =>
                      updateLoading({
                        ...loadingState,
                        delay: typeof v === "number" ? v : undefined,
                      })
                    }
                  />
                </FatForm.Item>
              </DisplayBox>
              <DisplayBox>
                <FatForm.Item
                  label={
                    <DisplayHighLight>
                      {i18n.text("block.button.config.loading.icon")}
                    </DisplayHighLight>
                  }
                >
                  <IconSelector
                    value={loadingState.icon || ""}
                    placeholder={i18n.text(
                      "block.button.config.icon.placeholder",
                    )}
                    onChange={(v) =>
                      updateLoading({
                        ...loadingState,
                        icon: v || "",
                      })
                    }
                  />
                </FatForm.Item>
              </DisplayBox>
            </>
          ) : null}
        </FatForm>
      </DisplayCollapse>
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default ButtonDisplay;
