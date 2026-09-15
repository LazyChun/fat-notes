import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./CheckboxDisplay.less";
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

const CheckboxDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const checkboxConf = currentBlock?.options?.checkbox;

  const options = checkboxConf?.options || [];

  const optionItems = useMemo(() => {
    return options.map((o) => ({ label: o.label, value: o.value }));
  }, [options]);

  const handleUpdateOption = (
    optionIndex: number,
    patch: Partial<Block.CheckboxOption>,
  ) => {
    const next = options.map((o, idx) =>
      idx === optionIndex ? { ...o, ...patch } : o,
    );
    dispatch(
      onUpdateEditBlock({
        path: "options.checkbox.options",
        value: next,
      }),
    );
  };

  const handleDeleteOption = (optionIndex: number) => {
    const next = options.filter((_, idx) => idx !== optionIndex);
    dispatch(
      onUpdateEditBlock({
        path: "options.checkbox.options",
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
        path: "options.checkbox.options",
        value: next,
      }),
    );
  };

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.input.config.basic")}>
        <FatForm>
          <VarNameInput baseKey={"checkbox"} />
          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.formItemLabel")}
              </DisplayHighLight>
            }
          >
            <Input
              allowClear={true}
              value={checkboxConf?.formItemLabel || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.checkbox.formItemLabel",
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
              mode="multiple"
              allowClear={true}
              value={(checkboxConf?.defaultValue || []) as never}
              options={optionItems}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.checkbox.defaultValue",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.checkbox.config.orientation")}
              </DisplayHighLight>
            }
          >
            <Select
              style={{ width: 240 }}
              value={checkboxConf?.orientation || "vertical"}
              options={[
                {
                  label: i18n.text(
                    "block.checkbox.config.orientation.vertical",
                  ),
                  value: "vertical",
                },
                {
                  label: i18n.text(
                    "block.checkbox.config.orientation.horizontal",
                  ),
                  value: "horizontal",
                },
              ]}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.checkbox.orientation",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <DisplayBox>
            <Space>
              <Button
                type={checkboxConf?.disabled ? "primary" : "default"}
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.checkbox.disabled",
                      value: !checkboxConf?.disabled,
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
        value={checkboxConf?.validateRuleIds || []}
        validateTrigger={checkboxConf?.validateTrigger || ["onChange"]}
        onValidateTriggerChange={(triggers) =>
          dispatch(
            onUpdateEditBlock({
              path: "options.checkbox.validateTrigger",
              value: triggers,
            }),
          )
        }
        onChange={(ids) =>
          dispatch(
            onUpdateEditBlock({
              path: "options.checkbox.validateRuleIds",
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

export default CheckboxDisplay;
