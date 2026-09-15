import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./Switch.less";
import { BlockFrame } from "../";
import { FatForm, BlockForm } from "components";
import { Switch as AntSwitch } from "antd";
import { useTriggerBlockActions } from "hooks";
import { time } from "utils";
import dayjs from "dayjs";

interface SwitchProps {
  item: Block.Item;
  inConfig?: boolean;
}

const VAR_NAME_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

interface SwitchRenderProps {
  disabled: boolean;
  antdSize?: "small";
  switchStyle?: React.CSSProperties;
  checked?: boolean;
  onChange?: unknown;
  onTrigger?: unknown;
}

const SwitchRender = (props: SwitchRenderProps) => {
  const { disabled, antdSize, switchStyle, checked, onChange, onTrigger } =
    props;

  return (
    <AntSwitch
      size={antdSize}
      style={switchStyle}
      disabled={disabled}
      checked={!!checked}
      onChange={(nextChecked) => {
        (onChange as unknown as (v: unknown) => void)?.(nextChecked);
        (onTrigger as unknown as (trigger: string, v: unknown) => void)?.(
          "onClick",
          nextChecked,
        );
      }}
    />
  );
};

const SwitchWidget = (props: SwitchProps) => {
  const { item, inConfig } = props;

  const switchProperty = item.options?.switch;

  const formItemName = useMemo(() => {
    const raw = String(switchProperty?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [switchProperty?.varName]);

  const varName = useMemo(() => {
    const raw = String(switchProperty?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [switchProperty?.varName]);

  const { handleTrigger } = useTriggerBlockActions({
    blockItem: item,
    inConfig,
    dimValues: {
      varName,
      value: "",
      triggerDate: dayjs().format(time.TIME_FORMAT),
    },
  });

  const formItemInitialValue = useMemo(() => {
    const d = switchProperty?.defaultValue;
    return typeof d === "boolean" ? d : undefined;
  }, [switchProperty?.defaultValue]);

  const { antdSize, switchStyle } = useMemo((): {
    antdSize?: "small";
    switchStyle?: React.CSSProperties;
  } => {
    const size = switchProperty?.size || "middle";
    if (size === "small") {
      return { antdSize: "small" as const, switchStyle: undefined };
    }
    if (size === "large") {
      return {
        antdSize: undefined,
        switchStyle: {
          transform: "scale(1.25)",
          transformOrigin: "left center",
        },
      };
    }
    return { antdSize: undefined, switchStyle: undefined };
  }, [switchProperty?.size]);

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockForm>
          <FatForm.Item
            name={formItemName}
            label={switchProperty?.formItemLabel}
            initialValue={formItemInitialValue}
            valuePropName={"checked"}
          >
            <SwitchRender
              antdSize={antdSize}
              switchStyle={switchStyle}
              disabled={!!switchProperty?.disabled}
              onTrigger={(_: string, nextChecked: unknown) => {
                handleTrigger("onClick", undefined, {
                  varName,
                  value: String(!!nextChecked),
                  triggerDate: dayjs().format(time.TIME_FORMAT),
                });
              }}
            />
          </FatForm.Item>
        </BlockForm>
      </div>
    </BlockFrame>
  );
};

export default SwitchWidget;
