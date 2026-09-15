import React, { useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./Radio.less";
import { BlockFrame } from "../";
import { FatForm, BlockForm } from "components";
import { Radio as AntRadio, Space } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchValidateRules,
  type ValidateRuleItem,
} from "reducers/settings/componentConfSlice";
import { useTriggerBlockActions, useBlockFormRules } from "hooks";
import { time } from "utils";
import dayjs from "dayjs";

interface RadioProps {
  item: Block.Item;
  inConfig?: boolean;
}

const VAR_NAME_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

const normalizeRadioValue = (
  rawValue: unknown,
  options: { label: string; value: string | number; disabled?: boolean }[],
) => {
  if (rawValue == null) return undefined;

  if (typeof rawValue === "string") {
    const v = rawValue.trim();
    if (!v) return undefined;
    if (options.some((o) => o.value === v)) return v;
    const n = Number(v);
    if (Number.isFinite(n) && options.some((o) => o.value === n)) return n;
    return v;
  }

  if (typeof rawValue === "number") {
    if (options.some((o) => o.value === rawValue)) return rawValue;
    const v = String(rawValue);
    if (options.some((o) => o.value === v)) return v;
    return rawValue;
  }

  return undefined;
};

interface RadioRenderProps {
  name?: string;
  disabled: boolean;
  optionType: "default" | "button";
  buttonStyle?: "outline" | "solid";
  size?: "small" | "middle" | "large";
  direction: "horizontal" | "vertical";
  block: boolean;
  radioGroup: boolean;
  options: { label: string; value: string | number; disabled?: boolean }[];
  value?: unknown;
  onChange?: unknown;
  onTrigger?: unknown;
}

const RadioRender = (props: RadioRenderProps) => {
  const {
    name,
    disabled,
    optionType,
    buttonStyle,
    size,
    direction,
    block,
    radioGroup,
    options,
    value,
    onChange,
    onTrigger,
  } = props;

  const normalizedValue = normalizeRadioValue(value, options);
  const resolvedOptionType = radioGroup ? optionType : "default";

  if (radioGroup) {
    return (
      <AntRadio.Group
        name={name}
        disabled={disabled}
        optionType={resolvedOptionType}
        buttonStyle={buttonStyle}
        size={size}
        value={normalizedValue}
        onChange={(e) => {
          const nextValue = e.target.value;
          (onChange as unknown as (v: unknown) => void)?.(nextValue);
          (onTrigger as unknown as (trigger: string, v: unknown) => void)?.(
            "onClick",
            nextValue,
          );
        }}
      >
        {resolvedOptionType === "button" ? (
          <>
            {options.map((o) => {
              const key = String(o.value);
              const childStyle =
                block && resolvedOptionType === "button"
                  ? { flex: 1, textAlign: "center" as const }
                  : undefined;
              const C =
                resolvedOptionType === "button" ? AntRadio.Button : AntRadio;
              return (
                <C
                  key={key}
                  value={o.value}
                  disabled={!!o.disabled}
                  style={childStyle}
                >
                  {o.label}
                </C>
              );
            })}
          </>
        ) : (
          <Space orientation={direction} size={8} wrap={!block}>
            {options.map((o) => {
              const key = String(o.value);
              const childStyle = block
                ? { flex: 1, textAlign: "center" as const }
                : undefined;
              const C = AntRadio;
              return (
                <C
                  key={key}
                  value={o.value}
                  disabled={!!o.disabled}
                  style={childStyle}
                >
                  {o.label}
                </C>
              );
            })}
          </Space>
        )}
      </AntRadio.Group>
    );
  }

  return (
    <Space orientation={direction} size={8} wrap={!block}>
      {options.map((o) => {
        const key = String(o.value);
        const checked = normalizedValue === o.value;
        const C = resolvedOptionType === "button" ? AntRadio.Button : AntRadio;
        return (
          <C
            key={key}
            checked={checked}
            disabled={disabled || !!o.disabled}
            onChange={() => {
              (onChange as unknown as (v: unknown) => void)?.(o.value);
              (onTrigger as unknown as (trigger: string, v: unknown) => void)?.(
                "onClick",
                o.value,
              );
            }}
          >
            {o.label}
          </C>
        );
      })}
    </Space>
  );
};

const RadioWidget = (props: RadioProps) => {
  const { item, inConfig } = props;
  const radioProperty = item.options?.radio;
  const dispatch = useAppDispatch();
  const {
    validateRules: validateRulesList,
    didLoadValidateRules,
    loadingValidateRules,
  } = useAppSelector((s) => s.componentConf);

  useEffect(() => {
    if (didLoadValidateRules) return;
    if (loadingValidateRules) return;
    dispatch(fetchValidateRules());
  }, [didLoadValidateRules, dispatch, loadingValidateRules]);

  const formItemName = useMemo(() => {
    const raw = String(radioProperty?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [radioProperty?.varName]);

  const varName = useMemo(() => {
    const raw = String(radioProperty?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [radioProperty?.varName]);

  const toDimValue = (v: unknown) => {
    if (v == null) return "";
    if (typeof v === "string") return v;
    if (typeof v === "number" || typeof v === "boolean") return String(v);
    try {
      return JSON.stringify(v);
    } catch {
      return String(v);
    }
  };

  const { handleTrigger } = useTriggerBlockActions({
    blockItem: item,
    inConfig,
    dimValues: {
      varName,
      value: "",
      triggerDate: dayjs().format(time.TIME_FORMAT),
    },
  });

  const options = useMemo(() => {
    return (radioProperty?.options || []).map((o) => ({
      label: o.label,
      value: o.value,
      disabled: !!o.disabled,
    }));
  }, [radioProperty?.options]);

  const formItemInitialValue = useMemo(() => {
    return normalizeRadioValue(radioProperty?.defaultValue, options);
  }, [options, radioProperty?.defaultValue]);

  const validateRuleById = useMemo(() => {
    const map = new Map<string, ValidateRuleItem>();
    (validateRulesList || []).forEach((r) => map.set(r.id, r));
    return map;
  }, [validateRulesList]);

  const formItemRules = useBlockFormRules({
    validateRuleIds: radioProperty?.validateRuleIds,
    validateRuleById,
  });

  const validateTrigger = useMemo(() => {
    const raw = radioProperty?.validateTrigger;
    if (!raw || raw.length === 0) return ["onChange"];
    const normalized = raw
      .map((t) => String(t || "").trim())
      .filter((t) => !!t);
    if (normalized.length === 0) return ["onChange"];
    const set = new Set(normalized);
    set.add("onChange");
    return Array.from(set);
  }, [radioProperty?.validateTrigger]);

  const direction = useMemo(() => {
    if (radioProperty?.orientation) return radioProperty.orientation;
    return radioProperty?.vertical ? "vertical" : "horizontal";
  }, [radioProperty?.orientation, radioProperty?.vertical]);

  const block = !!radioProperty?.block;
  const optionType = radioProperty?.optionType || "default";
  const radioGroup = radioProperty?.radioGroup !== false;

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockForm>
          <FatForm.Item
            name={formItemName}
            label={radioProperty?.formItemLabel}
            initialValue={formItemInitialValue}
            validateFirst={true}
            rules={formItemRules}
            validateTrigger={validateTrigger}
          >
            <RadioRender
              name={radioProperty?.name}
              disabled={!!radioProperty?.disabled}
              optionType={optionType}
              buttonStyle={radioProperty?.buttonStyle}
              size={radioProperty?.size}
              direction={direction}
              block={block}
              radioGroup={radioGroup}
              options={options}
              onTrigger={(_: string, nextValue: unknown) => {
                handleTrigger("onClick", undefined, {
                  varName,
                  value: toDimValue(nextValue),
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

export default RadioWidget;
