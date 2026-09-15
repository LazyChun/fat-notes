import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./AutoCompleteDisplay.less";
import {
  DisplayBox,
  DisplayCollapse,
  DisplayHighLight,
  InputStyleDisplay,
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

const AutoCompleteDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const autoCompleteConf = currentBlock?.options?.autoComplete;

  const options = autoCompleteConf?.options || [];

  const sizeValue = autoCompleteConf?.size || "middle";

  const handleUpdateOption = (
    optionIndex: number,
    patch: Partial<Block.AutoCompleteOption>,
  ) => {
    const next = options.map((o, idx) =>
      idx === optionIndex ? { ...o, ...patch } : o,
    );
    dispatch(
      onUpdateEditBlock({
        path: "options.autoComplete.options",
        value: next,
      }),
    );
  };

  const handleDeleteOption = (optionIndex: number) => {
    const next = options.filter((_, idx) => idx !== optionIndex);
    dispatch(
      onUpdateEditBlock({
        path: "options.autoComplete.options",
        value: next,
      }),
    );
  };

  const handleAddOption = () => {
    const next = options.concat({
      label: "",
      value: "",
      disabled: false,
    });
    dispatch(
      onUpdateEditBlock({
        path: "options.autoComplete.options",
        value: next,
      }),
    );
  };

  const defaultValueText = useMemo(() => {
    const v = autoCompleteConf?.defaultValue;
    if (v == null) return "";
    return String(v);
  }, [autoCompleteConf?.defaultValue]);

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.input.config.basic")}>
        <FatForm>
          <VarNameInput baseKey={"autoComplete"} />
          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.formItemLabel")}
              </DisplayHighLight>
            }
          >
            <Input
              allowClear={true}
              value={autoCompleteConf?.formItemLabel || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.autoComplete.formItemLabel",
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
              value={autoCompleteConf?.placeholder || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.autoComplete.placeholder",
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
            <Input
              allowClear={true}
              value={defaultValueText}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.autoComplete.defaultValue",
                    value: e.target.value || undefined,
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
              value={sizeValue}
              options={[
                { label: i18n.text("common.size.small"), value: "small" },
                { label: i18n.text("common.size.middle"), value: "middle" },
                { label: i18n.text("common.size.large"), value: "large" },
              ]}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.autoComplete.size",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <DisplayBox>
            <Space>
              <Button
                type={autoCompleteConf?.disabled ? "primary" : "default"}
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.autoComplete.disabled",
                      value: !autoCompleteConf?.disabled,
                    }),
                  )
                }
              >
                {i18n.text("block.input.config.disabled")}
              </Button>
              <Button
                type={autoCompleteConf?.allowClear ? "primary" : "default"}
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.autoComplete.allowClear",
                      value: !autoCompleteConf?.allowClear,
                    }),
                  )
                }
              >
                {i18n.text("block.input.config.allowClear")}
              </Button>
              <Button
                type={autoCompleteConf?.backfill ? "primary" : "default"}
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.autoComplete.backfill",
                      value: !autoCompleteConf?.backfill,
                    }),
                  )
                }
              >
                {i18n.text("block.autoComplete.config.backfill")}
              </Button>
              <Button
                type={
                  autoCompleteConf?.defaultActiveFirstOption
                    ? "primary"
                    : "default"
                }
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.autoComplete.defaultActiveFirstOption",
                      value: !autoCompleteConf?.defaultActiveFirstOption,
                    }),
                  )
                }
              >
                {i18n.text(
                  "block.autoComplete.config.defaultActiveFirstOption",
                )}
              </Button>
              <Button
                type={autoCompleteConf?.defaultOpen ? "primary" : "default"}
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.autoComplete.defaultOpen",
                      value: !autoCompleteConf?.defaultOpen,
                    }),
                  )
                }
              >
                {i18n.text("block.autoComplete.config.defaultOpen")}
              </Button>
              <Button
                type={autoCompleteConf?.filterOption ? "primary" : "default"}
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.autoComplete.filterOption",
                      value: !autoCompleteConf?.filterOption,
                    }),
                  )
                }
              >
                {i18n.text("block.autoComplete.config.filterOption")}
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
        value={autoCompleteConf?.validateRuleIds || []}
        validateTrigger={autoCompleteConf?.validateTrigger || ["onChange"]}
        onValidateTriggerChange={(triggers) =>
          dispatch(
            onUpdateEditBlock({
              path: "options.autoComplete.validateTrigger",
              value: triggers,
            }),
          )
        }
        onChange={(ids) =>
          dispatch(
            onUpdateEditBlock({
              path: "options.autoComplete.validateRuleIds",
              value: ids,
            }),
          )
        }
      />

      <InputStyleDisplay baseKey={"autoComplete"} />
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default AutoCompleteDisplay;
