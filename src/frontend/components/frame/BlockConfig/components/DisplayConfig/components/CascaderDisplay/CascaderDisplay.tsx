import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./CascaderDisplay.less";
import {
  DisplayBox,
  DisplayCollapse,
  DisplayHighLight,
  PanelDisplay,
  RelateLabelDisplay,
  ValidateRulesSelector,
  VarNameInput,
} from "../Common";
import { FatForm, FatJsonEditor, IconSelector } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import {
  Button,
  Cascader,
  Checkbox,
  Input,
  Select,
  Space,
  message,
} from "antd";

const SIZE_OPTIONS: {
  value: NonNullable<BlockOptions.Cascader["size"]>;
  label: string;
}[] = [
  { value: "small", label: "Small" },
  { value: "middle", label: "Middle" },
  { value: "large", label: "Large" },
];

const STATUS_OPTIONS: {
  value: NonNullable<BlockOptions.Cascader["status"]> | "unset";
  label: string;
}[] = [
  { value: "unset", label: "Auto" },
  { value: "error", label: "Error" },
  { value: "warning", label: "Warning" },
];

const VARIANT_OPTIONS: {
  value: NonNullable<BlockOptions.Cascader["variant"]> | "unset";
  label: string;
}[] = [
  { value: "unset", label: "Auto" },
  { value: "outlined", label: "Outlined" },
  { value: "filled", label: "Filled" },
  { value: "borderless", label: "Borderless" },
  { value: "underlined", label: "Underlined" },
];

const PLACEMENT_OPTIONS: {
  value: NonNullable<BlockOptions.Cascader["placement"]>;
  label: string;
}[] = [
  { value: "bottomLeft", label: "bottomLeft" },
  { value: "bottomRight", label: "bottomRight" },
  { value: "topLeft", label: "topLeft" },
  { value: "topRight", label: "topRight" },
];

const EXPAND_TRIGGER_OPTIONS: {
  value: NonNullable<BlockOptions.Cascader["expandTrigger"]>;
  label: string;
}[] = [
  { value: "click", label: "click" },
  { value: "hover", label: "hover" },
];

const SHOW_CHECKED_STRATEGY_OPTIONS: {
  value: NonNullable<BlockOptions.Cascader["showCheckedStrategy"]>;
  label: string;
}[] = [
  { value: "SHOW_PARENT", label: "SHOW_PARENT" },
  { value: "SHOW_CHILD", label: "SHOW_CHILD" },
];

const CascaderDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector((state) => state.blockEdit.currentBlock);
  const cascaderConf = currentBlock?.options?.cascader;

  const options = cascaderConf?.options || [];

  const isMultiple = !!cascaderConf?.multiple;

  const antdShowCheckedStrategy = useMemo(() => {
    const v = cascaderConf?.showCheckedStrategy;
    if (v === "SHOW_PARENT") return Cascader.SHOW_PARENT;
    if (v === "SHOW_CHILD") return Cascader.SHOW_CHILD;
    return undefined;
  }, [cascaderConf?.showCheckedStrategy]);

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.input.config.basic")}>
        <FatForm>
          <VarNameInput baseKey={"cascader"} />

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.formItemLabel")}
              </DisplayHighLight>
            }
          >
            <Input
              allowClear={true}
              value={cascaderConf?.formItemLabel || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.cascader.formItemLabel",
                    value: e.target.value || undefined,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.placeholder")}
              </DisplayHighLight>
            }
          >
            <Input
              allowClear={true}
              value={cascaderConf?.placeholder || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.cascader.placeholder",
                    value: e.target.value || undefined,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.cascader.config.defaultValue")}
              </DisplayHighLight>
            }
          >
            <Cascader
              style={{ width: "100%" }}
              options={options as never}
              multiple={isMultiple}
              placeholder={cascaderConf?.placeholder || undefined}
              allowClear={cascaderConf?.allowClear ?? true}
              maxTagCount={isMultiple ? cascaderConf?.maxTagCount : undefined}
              showCheckedStrategy={
                isMultiple ? antdShowCheckedStrategy : undefined
              }
              showSearch={!!cascaderConf?.showSearch}
              value={cascaderConf?.defaultValue as never}
              onChange={(v: unknown) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.cascader.defaultValue",
                    value: v as unknown as BlockOptions.CascaderValue,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.cascader.config.interaction")}
              </DisplayHighLight>
            }
          >
            <div className={styles.interactionBox}>
              <Space wrap={true} size={12}>
                <Checkbox
                  checked={isMultiple}
                  onChange={(e) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.cascader.multiple",
                        value: e.target.checked,
                      }),
                    )
                  }
                >
                  {i18n.text("block.cascader.config.multiple")}
                </Checkbox>
                <Checkbox
                  checked={cascaderConf?.allowClear ?? true}
                  onChange={(e) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.cascader.allowClear",
                        value: e.target.checked,
                      }),
                    )
                  }
                >
                  {i18n.text("block.input.config.allowClear")}
                </Checkbox>
                <Checkbox
                  checked={cascaderConf?.autoClearSearchValue ?? true}
                  onChange={(e) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.cascader.autoClearSearchValue",
                        value: e.target.checked,
                      }),
                    )
                  }
                >
                  {i18n.text("block.cascader.config.autoClearSearchValue")}
                </Checkbox>
                <Checkbox
                  checked={!!cascaderConf?.changeOnSelect}
                  onChange={(e) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.cascader.changeOnSelect",
                        value: e.target.checked,
                      }),
                    )
                  }
                >
                  {i18n.text("block.cascader.config.changeOnSelect")}
                </Checkbox>
                <Checkbox
                  checked={!!cascaderConf?.defaultOpen}
                  onChange={(e) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.cascader.defaultOpen",
                        value: e.target.checked,
                      }),
                    )
                  }
                >
                  {i18n.text("block.cascader.config.defaultOpen")}
                </Checkbox>
                <Checkbox
                  checked={!!cascaderConf?.showSearch}
                  onChange={(e) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.cascader.showSearch",
                        value: e.target.checked,
                      }),
                    )
                  }
                >
                  {i18n.text("block.cascader.config.showSearch")}
                </Checkbox>
                <Checkbox
                  checked={!!cascaderConf?.disabled}
                  onChange={(e) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.cascader.disabled",
                        value: e.target.checked,
                      }),
                    )
                  }
                >
                  {i18n.text("block.input.config.disabled")}
                </Checkbox>
              </Space>
            </div>
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.cascader.config.expandTrigger")}
              </DisplayHighLight>
            }
          >
            <Select
              style={{ width: 240 }}
              value={cascaderConf?.expandTrigger || "click"}
              options={EXPAND_TRIGGER_OPTIONS}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.cascader.expandTrigger",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.score.config.size")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={cascaderConf?.size || "middle"}
                options={SIZE_OPTIONS}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.cascader.size",
                      value: v,
                    }),
                  )
                }
              />
            </FatForm.Item>

            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.input.config.status")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={cascaderConf?.status || "unset"}
                options={STATUS_OPTIONS}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.cascader.status",
                      value: v === "unset" ? undefined : v,
                    }),
                  )
                }
              />
            </FatForm.Item>

            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.input.config.variant")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={cascaderConf?.variant || "unset"}
                options={VARIANT_OPTIONS}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.cascader.variant",
                      value: v === "unset" ? undefined : v,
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
                  {i18n.text("block.cascader.config.placement")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={cascaderConf?.placement || "bottomLeft"}
                options={PLACEMENT_OPTIONS}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.cascader.placement",
                      value: v,
                    }),
                  )
                }
              />
            </FatForm.Item>

            {isMultiple ? (
              <FatForm.Item
                label={
                  <DisplayHighLight>
                    {i18n.text("block.cascader.config.showCheckedStrategy")}
                  </DisplayHighLight>
                }
              >
                <Select
                  style={{ width: 240 }}
                  value={cascaderConf?.showCheckedStrategy || "SHOW_PARENT"}
                  options={SHOW_CHECKED_STRATEGY_OPTIONS}
                  onChange={(v) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.cascader.showCheckedStrategy",
                        value: v,
                      }),
                    )
                  }
                />
              </FatForm.Item>
            ) : null}
          </DisplayBox>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.cascader.config.expandIcon")}
              </DisplayHighLight>
            }
          >
            <IconSelector
              value={cascaderConf?.expandIcon || ""}
              placeholder={"[icon]ICON_NAME"}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.cascader.expandIcon",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.cascader.config.suffixIcon")}
              </DisplayHighLight>
            }
          >
            <IconSelector
              value={cascaderConf?.suffixIcon || ""}
              placeholder={"[icon]ICON_NAME"}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.cascader.suffixIcon",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.cascader.config.maxTagCount")}
              </DisplayHighLight>
            }
          >
            <Select
              style={{ width: 240 }}
              disabled={!isMultiple}
              value={cascaderConf?.maxTagCount || "responsive"}
              options={[
                { label: "responsive", value: "responsive" },
                { label: "1", value: 1 },
                { label: "2", value: 2 },
                { label: "3", value: 3 },
                { label: "5", value: 5 },
                { label: "10", value: 10 },
              ]}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.cascader.maxTagCount",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.cascader.config.maxTagPlaceholder")}
              </DisplayHighLight>
            }
          >
            <Input
              disabled={!isMultiple}
              allowClear={true}
              value={cascaderConf?.maxTagPlaceholder || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.cascader.maxTagPlaceholder",
                    value: e.target.value || undefined,
                  }),
                )
              }
            />
          </FatForm.Item>
        </FatForm>
      </DisplayCollapse>

      <DisplayCollapse title={i18n.text("block.cascader.config.options")}>
        <DisplayBox>
          <Space orientation="vertical" style={{ width: "100%" }} size={8}>
            <FatJsonEditor
              collapse={true}
              rootName={""}
              value={options as unknown as object}
              onChange={(json) => {
                if (!Array.isArray(json)) {
                  message.error(
                    i18n.text("block.cascader.config.options.invalid"),
                  );
                  return;
                }
                dispatch(
                  onUpdateEditBlock({
                    path: "options.cascader.options",
                    value: json as unknown as BlockOptions.CascaderOption[],
                  }),
                );
              }}
            />
            <Space>
              <Button
                onClick={() => {
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.cascader.options",
                      value: [],
                    }),
                  );
                }}
              >
                {i18n.text("common.clear")}
              </Button>
            </Space>
          </Space>
        </DisplayBox>
      </DisplayCollapse>

      <ValidateRulesSelector
        labelTextId={"block.input.config.validateRules"}
        value={cascaderConf?.validateRuleIds || []}
        validateTrigger={cascaderConf?.validateTrigger || ["onChange"]}
        onValidateTriggerChange={(triggers) =>
          dispatch(
            onUpdateEditBlock({
              path: "options.cascader.validateTrigger",
              value: triggers,
            }),
          )
        }
        onChange={(ids) =>
          dispatch(
            onUpdateEditBlock({
              path: "options.cascader.validateRuleIds",
              value: ids,
            }),
          )
        }
      />

      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default CascaderDisplay;
