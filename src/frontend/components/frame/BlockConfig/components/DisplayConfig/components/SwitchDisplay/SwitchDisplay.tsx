import React from "react";
import classNames from "classnames";
import styles from "./SwitchDisplay.less";
import {
  DisplayCollapse,
  DisplayBox,
  DisplayHighLight,
  PanelDisplay,
  RelateLabelDisplay,
  VarNameInput,
} from "../Common";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Input, Select, Switch } from "antd";

const SIZE_OPTIONS: {
  value: NonNullable<BlockOptions.Switch["size"]>;
  label: string;
}[] = [
  { value: "small", label: "Small" },
  { value: "middle", label: "Middle" },
  { value: "large", label: "Large" },
];

const SwitchDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );

  const switchConf = currentBlock?.options?.switch;

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.input.config.basic")}>
        <FatForm>
          <VarNameInput baseKey={"switch"} />

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.formItemLabel")}
              </DisplayHighLight>
            }
          >
            <Input
              allowClear={true}
              value={switchConf?.formItemLabel || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.switch.formItemLabel",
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
                value={switchConf?.size || "middle"}
                options={SIZE_OPTIONS}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.switch.size",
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
              <Switch
                checked={!!switchConf?.defaultValue}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.switch.defaultValue",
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
                checked={!!switchConf?.disabled}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.switch.disabled",
                      value: checked,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>
        </FatForm>
      </DisplayCollapse>
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default SwitchDisplay;
