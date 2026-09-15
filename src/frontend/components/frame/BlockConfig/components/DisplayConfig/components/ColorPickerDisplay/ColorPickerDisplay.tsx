import React from "react";
import classNames from "classnames";
import styles from "./ColorPickerDisplay.less";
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
  value: NonNullable<BlockOptions.ColorPicker["size"]>;
  label: string;
}[] = [
  { value: "small", label: "Small" },
  { value: "middle", label: "Middle" },
  { value: "large", label: "Large" },
];

const ColorPickerDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const conf = currentBlock?.options?.colorPicker;

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.input.config.basic")}>
        <FatForm>
          <VarNameInput baseKey={"colorPicker"} />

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
                    path: "options.colorPicker.formItemLabel",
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
                      path: "options.colorPicker.size",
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
                      path: "options.colorPicker.defaultValue",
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
                  {i18n.text("block.input.config.allowClear")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={conf?.allowClear ?? true}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.colorPicker.allowClear",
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
                  {i18n.text("block.colorPicker.config.showText")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!conf?.showText}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.colorPicker.showText",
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
                  {i18n.text("block.input.config.disabled")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!conf?.disabled}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.colorPicker.disabled",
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
              path: "options.colorPicker.validateTrigger",
              value: triggers,
            }),
          )
        }
        onChange={(ids) =>
          dispatch(
            onUpdateEditBlock({
              path: "options.colorPicker.validateRuleIds",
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

export default ColorPickerDisplay;
