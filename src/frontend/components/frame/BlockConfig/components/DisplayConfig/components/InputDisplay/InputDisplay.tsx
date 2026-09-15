import React from "react";
import classNames from "classnames";
import styles from "./InputDisplay.less";
import {
  DisplayCollapse,
  PanelDisplay,
  DisplayBox,
  DisplayHighLight,
  InputStyleDisplay,
  RelateLabelDisplay,
  ValidateRulesSelector,
  VarNameInput,
} from "../Common";
import { FatForm, IconSelector } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Button, Input, InputNumber, Select, Space } from "antd";

const INPUT_TYPE_OPTIONS: { value: BlockOptions.InputType; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "password", label: "Password" },
  { value: "number", label: "Number" },
  { value: "textarea", label: "Textarea" },
];

const InputDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const inputConf = currentBlock?.options?.input;

  const inputType = inputConf?.inputType || "text";

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.input.config.basic")}>
        <FatForm>
          <VarNameInput baseKey={"input"} />
          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.formItemLabel")}
              </DisplayHighLight>
            }
          >
            <Input
              allowClear={true}
              value={inputConf?.formItemLabel || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.input.formItemLabel",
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
              value={inputConf?.placeholder || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.input.placeholder",
                    value: e.target.value || undefined,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.inputType")}
              </DisplayHighLight>
            }
          >
            <Select
              style={{ width: 240 }}
              value={inputType}
              options={INPUT_TYPE_OPTIONS}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.input.inputType",
                    value: v,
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
            {inputType === "number" ? (
              <InputNumber
                style={{ width: 240 }}
                value={
                  typeof inputConf?.defaultValue === "number"
                    ? inputConf?.defaultValue
                    : undefined
                }
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.input.defaultValue",
                      value: typeof v === "number" ? v : undefined,
                    }),
                  )
                }
              />
            ) : (
              <Input
                allowClear={true}
                value={
                  typeof inputConf?.defaultValue === "string"
                    ? inputConf?.defaultValue
                    : ""
                }
                onChange={(e) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.input.defaultValue",
                      value: e.target.value || undefined,
                    }),
                  )
                }
              />
            )}
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.prefix")}
              </DisplayHighLight>
            }
          >
            <IconSelector
              value={inputConf?.prefix || ""}
              placeholder={"[icon]ICON_NAME"}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.input.prefix",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.suffix")}
              </DisplayHighLight>
            }
          >
            <IconSelector
              value={inputConf?.suffix || ""}
              placeholder={"[icon]ICON_NAME"}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.input.suffix",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.length")}
              </DisplayHighLight>
            }
          >
            <Space>
              <InputNumber
                style={{ width: 160 }}
                placeholder={i18n.text("block.input.config.minLength")}
                min={0}
                value={inputConf?.minLength}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.input.minLength",
                      value: typeof v === "number" ? v : undefined,
                    }),
                  )
                }
              />
              <InputNumber
                style={{ width: 160 }}
                placeholder={i18n.text("block.input.config.maxLength")}
                min={0}
                value={inputConf?.maxLength}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.input.maxLength",
                      value: typeof v === "number" ? v : undefined,
                    }),
                  )
                }
              />
              <Button
                type={inputConf?.showCount ? "primary" : "default"}
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.input.showCount",
                      value: !inputConf?.showCount,
                    }),
                  )
                }
              >
                {i18n.text("block.input.config.showCount")}
              </Button>
            </Space>
          </FatForm.Item>

          {inputType === "textarea" ? (
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.input.config.rows")}
                </DisplayHighLight>
              }
            >
              <InputNumber
                style={{ width: 240 }}
                min={1}
                value={inputConf?.rows}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.input.rows",
                      value: typeof v === "number" ? v : undefined,
                    }),
                  )
                }
              />
            </FatForm.Item>
          ) : null}

          {inputType === "number" ? (
            <DisplayBox>
              <Space orientation="vertical" style={{ width: "100%" }} size={8}>
                <FatForm.Item
                  label={
                    <DisplayHighLight>
                      {i18n.text("block.input.config.numberRange")}
                    </DisplayHighLight>
                  }
                >
                  <Space>
                    <InputNumber
                      style={{ width: 160 }}
                      placeholder={i18n.text("block.input.config.min")}
                      value={inputConf?.min}
                      onChange={(v) =>
                        dispatch(
                          onUpdateEditBlock({
                            path: "options.input.min",
                            value: typeof v === "number" ? v : undefined,
                          }),
                        )
                      }
                    />
                    <InputNumber
                      style={{ width: 160 }}
                      placeholder={i18n.text("block.input.config.max")}
                      value={inputConf?.max}
                      onChange={(v) =>
                        dispatch(
                          onUpdateEditBlock({
                            path: "options.input.max",
                            value: typeof v === "number" ? v : undefined,
                          }),
                        )
                      }
                    />
                    <InputNumber
                      style={{ width: 160 }}
                      placeholder={i18n.text("block.input.config.step")}
                      value={inputConf?.step}
                      onChange={(v) =>
                        dispatch(
                          onUpdateEditBlock({
                            path: "options.input.step",
                            value: typeof v === "number" ? v : undefined,
                          }),
                        )
                      }
                    />
                  </Space>
                </FatForm.Item>
              </Space>
            </DisplayBox>
          ) : null}

          <DisplayBox>
            <Space>
              <Button
                type={inputConf?.disabled ? "primary" : "default"}
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.input.disabled",
                      value: !inputConf?.disabled,
                    }),
                  )
                }
              >
                {i18n.text("block.input.config.disabled")}
              </Button>
              <Button
                type={inputConf?.readOnly ? "primary" : "default"}
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.input.readOnly",
                      value: !inputConf?.readOnly,
                    }),
                  )
                }
              >
                {i18n.text("block.input.config.readOnly")}
              </Button>
              <Button
                type={inputConf?.allowClear ? "primary" : "default"}
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.input.allowClear",
                      value: !inputConf?.allowClear,
                    }),
                  )
                }
              >
                {i18n.text("block.input.config.allowClear")}
              </Button>
            </Space>
          </DisplayBox>
        </FatForm>
      </DisplayCollapse>
      <ValidateRulesSelector
        labelTextId={"block.input.config.validateRules"}
        value={inputConf?.validateRuleIds || []}
        validateTrigger={inputConf?.validateTrigger || ["onChange"]}
        onValidateTriggerChange={(triggers) =>
          dispatch(
            onUpdateEditBlock({
              path: "options.input.validateTrigger",
              value: triggers,
            }),
          )
        }
        onChange={(ids) =>
          dispatch(
            onUpdateEditBlock({
              path: "options.input.validateRuleIds",
              value: ids,
            }),
          )
        }
      />
      <InputStyleDisplay baseKey={"input"} />
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default InputDisplay;
