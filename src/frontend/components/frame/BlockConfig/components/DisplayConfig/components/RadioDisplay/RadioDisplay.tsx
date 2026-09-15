import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./RadioDisplay.less";
import {
  DisplayBox,
  DisplayCollapse,
  DisplayHighLight,
  PanelDisplay,
  RelateLabelDisplay,
  SelectOptionsDisplay,
  ValidateRulesSelector,
  VarNameInput,
} from "../Common";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Button, Input, Select, Space } from "antd";
import { basic } from "utils";

const RadioDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const radioConf = currentBlock?.options?.radio;

  const options = radioConf?.options || [];

  const optionItems = useMemo(() => {
    return options.map((o) => ({ label: o.label, value: o.value }));
  }, [options]);

  const handleUpdateOption = (
    optionIndex: number,
    patch: Partial<Block.RadioOption>,
  ) => {
    const next = options.map((o, idx) =>
      idx === optionIndex ? { ...o, ...patch } : o,
    );
    dispatch(
      onUpdateEditBlock({
        path: "options.radio.options",
        value: next,
      }),
    );
  };

  const handleDeleteOption = (optionIndex: number) => {
    const next = options.filter((_, idx) => idx !== optionIndex);
    dispatch(
      onUpdateEditBlock({
        path: "options.radio.options",
        value: next,
      }),
    );
  };

  const handleAddOption = () => {
    const next = options.concat({
      id: basic.uuid(),
      label: "",
      value: "",
      disabled: false,
    });
    dispatch(
      onUpdateEditBlock({
        path: "options.radio.options",
        value: next,
      }),
    );
  };

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.input.config.basic")}>
        <FatForm>
          <VarNameInput baseKey={"radio"} />
          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.formItemLabel")}
              </DisplayHighLight>
            }
          >
            <Input
              allowClear={true}
              value={radioConf?.formItemLabel || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.radio.formItemLabel",
                    value: e.target.value || undefined,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.defaultValue")}
              </DisplayHighLight>
            }
          >
            <Select
              style={{ width: 240 }}
              allowClear={true}
              value={radioConf?.defaultValue as never}
              options={optionItems}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.radio.defaultValue",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.radio.config.orientation")}
              </DisplayHighLight>
            }
          >
            <Select
              style={{ width: 240 }}
              value={radioConf?.orientation || "horizontal"}
              options={[
                {
                  label: i18n.text(
                    "block.radio.config.orientation.horizontal",
                  ),
                  value: "horizontal",
                },
                {
                  label: i18n.text("block.radio.config.orientation.vertical"),
                  value: "vertical",
                },
              ]}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.radio.orientation",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.radio.config.optionType")}
              </DisplayHighLight>
            }
          >
            <Select
              style={{ width: 240 }}
              value={radioConf?.optionType || "default"}
              options={[
                {
                  label: i18n.text("block.radio.config.optionType.default"),
                  value: "default",
                },
                {
                  label: i18n.text("block.radio.config.optionType.button"),
                  value: "button",
                },
              ]}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.radio.optionType",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.radio.config.buttonStyle")}
              </DisplayHighLight>
            }
          >
            <Select
              style={{ width: 240 }}
              value={radioConf?.buttonStyle || "outline"}
              options={[
                {
                  label: i18n.text("block.radio.config.buttonStyle.outline"),
                  value: "outline",
                },
                {
                  label: i18n.text("block.radio.config.buttonStyle.solid"),
                  value: "solid",
                },
              ]}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.radio.buttonStyle",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.style.size")}
              </DisplayHighLight>
            }
          >
            <Select
              style={{ width: 240 }}
              value={radioConf?.size || "middle"}
              options={[
                { label: i18n.text("common.size.small"), value: "small" },
                { label: i18n.text("common.size.middle"), value: "middle" },
                { label: i18n.text("common.size.large"), value: "large" },
              ]}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.radio.size",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <DisplayBox>
            <Space>
              <Button
                type={radioConf?.radioGroup !== false ? "primary" : "default"}
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.radio.radioGroup",
                      value: radioConf?.radioGroup === false,
                    }),
                  )
                }
              >
                {i18n.text("block.radio.config.radioGroup")}
              </Button>
              <Button
                type={radioConf?.block ? "primary" : "default"}
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.radio.block",
                      value: !radioConf?.block,
                    }),
                  )
                }
              >
                {i18n.text("block.radio.config.block")}
              </Button>
              <Button
                type={radioConf?.disabled ? "primary" : "default"}
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.radio.disabled",
                      value: !radioConf?.disabled,
                    }),
                  )
                }
              >
                {i18n.text("block.input.config.disabled")}
              </Button>
            </Space>
          </DisplayBox>
        </FatForm>
      </DisplayCollapse>

      <SelectOptionsDisplay
        options={options}
        onAddOption={handleAddOption}
        onDeleteOption={handleDeleteOption}
        onUpdateOption={handleUpdateOption}
      />

      <ValidateRulesSelector
        labelTextId={"block.input.config.validateRules"}
        value={radioConf?.validateRuleIds || []}
        validateTrigger={radioConf?.validateTrigger || ["onChange"]}
        onValidateTriggerChange={(triggers) =>
          dispatch(
            onUpdateEditBlock({
              path: "options.radio.validateTrigger",
              value: triggers,
            }),
          )
        }
        onChange={(ids) =>
          dispatch(
            onUpdateEditBlock({
              path: "options.radio.validateRuleIds",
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

export default RadioDisplay;
