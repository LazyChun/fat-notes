import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./MulitSelectDisplay.less";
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
import { FatForm, IconSelector } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Button, Input, Select, Space } from "antd";
import { basic } from "utils";

const MulitSelectDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const selectConf = currentBlock?.options?.mulitSelect;

  const options = selectConf?.options || [];

  const optionItems = useMemo(() => {
    return options.map((o) => ({ label: o.label, value: o.value }));
  }, [options]);

  const handleUpdateOption = (
    optionIndex: number,
    patch: Partial<Block.SelectOption>,
  ) => {
    const next = options.map((o, idx) =>
      idx === optionIndex ? { ...o, ...patch } : o,
    );
    dispatch(
      onUpdateEditBlock({
        path: "options.mulitSelect.options",
        value: next,
      }),
    );
  };

  const handleDeleteOption = (optionIndex: number) => {
    const next = options.filter((_, idx) => idx !== optionIndex);
    dispatch(
      onUpdateEditBlock({
        path: "options.mulitSelect.options",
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
        path: "options.mulitSelect.options",
        value: next,
      }),
    );
  };

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.input.config.basic")}>
        <FatForm>
          <VarNameInput baseKey={"mulitSelect"} />
          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.formItemLabel")}
              </DisplayHighLight>
            }
          >
            <Input
              allowClear={true}
              value={selectConf?.formItemLabel || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.mulitSelect.formItemLabel",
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
              value={selectConf?.placeholder || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.mulitSelect.placeholder",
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
              mode="multiple"
              style={{ width: 240 }}
              allowClear={true}
              value={(selectConf?.defaultValue || []) as never}
              options={optionItems}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.mulitSelect.defaultValue",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.prefix")}
              </DisplayHighLight>
            }
          >
            <IconSelector
              value={selectConf?.prefix || ""}
              placeholder={"[icon]ICON_NAME"}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.mulitSelect.prefix",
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
              value={selectConf?.suffix || ""}
              placeholder={"[icon]ICON_NAME"}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.mulitSelect.suffix",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>

          <DisplayBox>
            <Space>
              <Button
                type={selectConf?.disabled ? "primary" : "default"}
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.mulitSelect.disabled",
                      value: !selectConf?.disabled,
                    }),
                  )
                }
              >
                {i18n.text("block.input.config.disabled")}
              </Button>
              <Button
                type={selectConf?.readOnly ? "primary" : "default"}
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.mulitSelect.readOnly",
                      value: !selectConf?.readOnly,
                    }),
                  )
                }
              >
                {i18n.text("block.input.config.readOnly")}
              </Button>
              <Button
                type={selectConf?.allowClear ? "primary" : "default"}
                onClick={() =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.mulitSelect.allowClear",
                      value: !selectConf?.allowClear,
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

      <SelectOptionsDisplay
        options={options}
        onAddOption={handleAddOption}
        onDeleteOption={handleDeleteOption}
        onUpdateOption={handleUpdateOption}
      />

      <ValidateRulesSelector
        labelTextId={"block.input.config.validateRules"}
        value={selectConf?.validateRuleIds || []}
        validateTrigger={selectConf?.validateTrigger || ["onChange"]}
        onValidateTriggerChange={(triggers) =>
          dispatch(
            onUpdateEditBlock({
              path: "options.mulitSelect.validateTrigger",
              value: triggers,
            }),
          )
        }
        onChange={(ids) =>
          dispatch(
            onUpdateEditBlock({
              path: "options.mulitSelect.validateRuleIds",
              value: ids,
            }),
          )
        }
      />
      <InputStyleDisplay baseKey={"mulitSelect"} />
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default MulitSelectDisplay;
