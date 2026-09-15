import React from "react";
import classNames from "classnames";
import styles from "./InputStyleDisplay.less";
import { ColorSelector, FatForm } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Input, Radio, Space, Switch } from "antd";
import {
  BoxBordersRadius,
  BoxBordersWidth,
  DisplayBox,
  DisplayCollapse,
  DisplayHighLight,
} from "../../Common";

interface InputStyleDisplayProps {
  baseKey: string;
}

const InputStyleDisplay = (props: InputStyleDisplayProps) => {
  const { baseKey } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const inputStyle = useAppSelector((state) => {
    const options = state.blockEdit.currentBlock?.options as unknown as
      | Record<string, unknown>
      | undefined;
    const conf = options?.[baseKey];
    if (!conf || typeof conf !== "object") return undefined;
    if (!("inputStyle" in conf)) return undefined;
    const v = (conf as { inputStyle?: unknown }).inputStyle;
    return v as BlockOptions.InputStyle | undefined;
  });

  const size = inputStyle?.size || "middle";
  const showShadow = !!inputStyle?.showShadow;

  const handleUpdate = (key: keyof BlockOptions.InputStyle, value: unknown) => {
    dispatch(
      onUpdateEditBlock({
        path: `options.${baseKey}.inputStyle.${key}`,
        value,
      }),
    );
  };

  return (
    <DisplayCollapse
      title={i18n.text("block.input.config.style")}
      defaultExpand={false}
    >
      <FatForm>
        <DisplayBox className={classNames(styles.container)}>
          <FatForm.Item
            colon={false}
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.style.size")}
              </DisplayHighLight>
            }
          >
            <Radio.Group
              value={size}
              onChange={(e) =>
                handleUpdate(
                  "size",
                  e.target.value as BlockOptions.InputStyle["size"],
                )
              }
            >
              <Radio.Button value={"small"}>
                <DisplayHighLight>
                  {i18n.text("common.size.small")}
                </DisplayHighLight>
              </Radio.Button>
              <Radio.Button value={"middle"}>
                <DisplayHighLight>
                  {i18n.text("common.size.middle")}
                </DisplayHighLight>
              </Radio.Button>
              <Radio.Button value={"large"}>
                <DisplayHighLight>
                  {i18n.text("common.size.large")}
                </DisplayHighLight>
              </Radio.Button>
            </Radio.Group>
          </FatForm.Item>
        </DisplayBox>

        <DisplayBox>
          <FatForm.Item
            colon={false}
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.style.bgColor")}
              </DisplayHighLight>
            }
          >
            <Space>
              <ColorSelector
                allowClear={true}
                value={inputStyle?.bgColor ?? "#ffffff"}
                onSelect={(v) => handleUpdate("bgColor", v || undefined)}
                type={"textBg"}
              />
            </Space>
          </FatForm.Item>
        </DisplayBox>

        <DisplayBox>
          <FatForm.Item
            colon={false}
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.style.width")}
              </DisplayHighLight>
            }
          >
            <Input
              allowClear={true}
              value={inputStyle?.width || ""}
              placeholder={i18n.text(
                "block.input.config.style.width.placeholder",
              )}
              onChange={(e) =>
                handleUpdate("width", e.target.value || undefined)
              }
            />
          </FatForm.Item>
        </DisplayBox>

        <DisplayBox>
          <FatForm.Item
            colon={false}
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.style.height")}
              </DisplayHighLight>
            }
          >
            <Input
              allowClear={true}
              value={inputStyle?.height || ""}
              placeholder={i18n.text(
                "block.input.config.style.height.placeholder",
              )}
              onChange={(e) =>
                handleUpdate("height", e.target.value || undefined)
              }
            />
          </FatForm.Item>
        </DisplayBox>

        <DisplayBox>
          <FatForm.Item
            colon={false}
            label={
              <DisplayHighLight>
                {i18n.text("common.config.display.panel.title.openShadow")}
              </DisplayHighLight>
            }
          >
            <Switch
              checked={showShadow}
              onChange={(v) => handleUpdate("showShadow", v)}
            />
          </FatForm.Item>
        </DisplayBox>

        <DisplayBox>
          <FatForm.Item
            colon={false}
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.style.shadow")}
              </DisplayHighLight>
            }
          >
            <Space style={{ width: "100%" }} orientation="vertical" size={8}>
              <Input
                allowClear={true}
                disabled={!showShadow}
                value={inputStyle?.shadow || ""}
                placeholder={i18n.text(
                  "block.input.config.style.shadow.placeholder",
                )}
                onChange={(e) =>
                  handleUpdate("shadow", e.target.value || undefined)
                }
              />
            </Space>
          </FatForm.Item>
        </DisplayBox>

        <BoxBordersWidth borderPath={`${baseKey}.inputStyle.border`} />
        <BoxBordersRadius radiusPath={`${baseKey}.inputStyle.radius`} />
      </FatForm>
    </DisplayCollapse>
  );
};

export default InputStyleDisplay;
