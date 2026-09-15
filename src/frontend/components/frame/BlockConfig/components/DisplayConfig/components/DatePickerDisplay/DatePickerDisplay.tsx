import React from "react";
import classNames from "classnames";
import styles from "./DatePickerDisplay.less";
import {
  DisplayBox,
  DisplayCollapse,
  DisplayHighLight,
  PanelDisplay,
  RelateLabelDisplay,
  VarNameInput,
  ValidateRulesSelector,
} from "../Common";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Input, Select, Switch } from "antd";

const SIZE_OPTIONS: {
  value: NonNullable<BlockOptions.DatePicker["size"]>;
  label: string;
}[] = [
  { value: "small", label: "Small" },
  { value: "middle", label: "Middle" },
  { value: "large", label: "Large" },
];

const PICKER_OPTIONS: {
  value: NonNullable<BlockOptions.DatePicker["picker"]>;
  label: string;
}[] = [
  { value: "date", label: "Date" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "quarter", label: "Quarter" },
  { value: "year", label: "Year" },
  { value: "time", label: "Time" },
];

const DatePickerDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const conf = currentBlock?.options?.datePicker;

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.input.config.basic")}>
        <FatForm>
          <VarNameInput baseKey={"datePicker"} />

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.formItemLabel")}
              </DisplayHighLight>
            }
          >
            <Input
              allowClear={true}
              value={conf?.formItemLabel || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.datePicker.formItemLabel",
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
              value={conf?.placeholder || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.datePicker.placeholder",
                    value: e.target.value || undefined,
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
                value={conf?.size || "middle"}
                options={SIZE_OPTIONS}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.datePicker.size",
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
                  {i18n.text("block.datePicker.config.picker")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={conf?.picker || "date"}
                options={PICKER_OPTIONS}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.datePicker.picker",
                      value: v,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.datePicker.config.format")}
              </DisplayHighLight>
            }
          >
            <Input
              allowClear={true}
              value={conf?.format || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.datePicker.format",
                    value: e.target.value || undefined,
                  }),
                )
              }
            />
          </FatForm.Item>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.input.config.allowClear")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={
                  typeof conf?.allowClear === "boolean" ? conf.allowClear : true
                }
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.datePicker.allowClear",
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
                  {i18n.text("block.datePicker.config.showTime")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!conf?.showTime}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.datePicker.showTime",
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
                  {i18n.text("block.input.config.defaultValue")}
                </DisplayHighLight>
              }
            >
              <Input
                allowClear={true}
                value={String(conf?.defaultValue ?? "")}
                onChange={(e) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.datePicker.defaultValue",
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
                  {i18n.text("block.input.config.disabled")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!conf?.disabled}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.datePicker.disabled",
                      value: checked,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>
        </FatForm>
      </DisplayCollapse>

      <ValidateRulesSelector
        labelTextId={"block.input.config.validateRules"}
        value={conf?.validateRuleIds || []}
        validateTrigger={conf?.validateTrigger || ["onChange"]}
        onValidateTriggerChange={(triggers) =>
          dispatch(
            onUpdateEditBlock({
              path: "options.datePicker.validateTrigger",
              value: triggers,
            }),
          )
        }
        onChange={(ids) =>
          dispatch(
            onUpdateEditBlock({
              path: "options.datePicker.validateRuleIds",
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
export default DatePickerDisplay;
