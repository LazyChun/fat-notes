/*
 * @Author: zhangchun
 * @Date: 2026-09-15 22:59:35
 * @Last Modified by:   zhangchun
 * @Last Modified time: 2026-09-15 22:59:35
 */
import React, { useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./Checkbox.less";
import { BlockFrame } from "../";
import { FatForm, BlockForm } from "components";
import { Checkbox as AntCheckbox, Space } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchValidateRules,
  type ValidateRuleItem,
} from "reducers/settings/componentConfSlice";
import { useTriggerBlockActions, useBlockFormRules } from "hooks";
import { time } from "utils";
import dayjs from "dayjs";

interface CheckboxProps {
  item: Block.Item;
  inConfig?: boolean;
}

const VAR_NAME_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

const normalizeCheckboxValue = (
  rawValue: unknown,
  options: { label: string; value: string | number; disabled?: boolean }[],
) => {
  const set = new Set(options.map((o) => o.value));
  if (!Array.isArray(rawValue)) return [];

  const normalized: (string | number)[] = [];
  rawValue.forEach((it) => {
    if (typeof it === "string") {
      const v = it.trim();
      if (!v) return;
      if (set.has(v)) {
        normalized.push(v);
        return;
      }
      const n = Number(v);
      if (Number.isFinite(n) && set.has(n)) {
        normalized.push(n);
        return;
      }
      if (set.has(v)) normalized.push(v);
      return;
    }
    if (typeof it === "number") {
      if (set.has(it)) {
        normalized.push(it);
        return;
      }
      const v = String(it);
      if (set.has(v)) normalized.push(v);
      return;
    }
  });

  return Array.from(new Set(normalized));
};

interface CheckboxRenderProps {
  name?: string;
  disabled: boolean;
  direction: "horizontal" | "vertical";
  options: { label: string; value: string | number; disabled?: boolean }[];
  value?: unknown;
  onChange?: unknown;
  onTrigger?: unknown;
}

const CheckboxRender = (props: CheckboxRenderProps) => {
  const { name, disabled, direction, options, value, onChange, onTrigger } =
    props;

  const normalizedValue = normalizeCheckboxValue(value, options);

  return (
    <AntCheckbox.Group
      name={name}
      disabled={disabled}
      value={normalizedValue}
      onChange={(next) => {
        (onChange as unknown as (v: unknown) => void)?.(next);
        (onTrigger as unknown as (trigger: string, v: unknown) => void)?.(
          "onClick",
          next,
        );
      }}
    >
      <Space orientation={direction} size={6} wrap={direction === "horizontal"}>
        {options.map((o) => {
          const key = String(o.value);
          return (
            <AntCheckbox key={key} value={o.value} disabled={!!o.disabled}>
              {o.label}
            </AntCheckbox>
          );
        })}
      </Space>
    </AntCheckbox.Group>
  );
};

const CheckboxWidget = (props: CheckboxProps) => {
  const { item, inConfig } = props;
  const checkboxProperty = item.options?.checkbox;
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
    const raw = String(checkboxProperty?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [checkboxProperty?.varName]);

  const varName = useMemo(() => {
    const raw = String(checkboxProperty?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [checkboxProperty?.varName]);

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
      values: "",
      triggerDate: dayjs().format(time.TIME_FORMAT),
    },
  });

  const options = useMemo(() => {
    return (checkboxProperty?.options || []).map((o) => ({
      label: o.label,
      value: o.value,
      disabled: !!o.disabled,
    }));
  }, [checkboxProperty?.options]);

  const formItemInitialValue = useMemo(() => {
    return normalizeCheckboxValue(checkboxProperty?.defaultValue, options);
  }, [checkboxProperty?.defaultValue, options]);

  const validateRuleById = useMemo(() => {
    const map = new Map<string, ValidateRuleItem>();
    (validateRulesList || []).forEach((r) => map.set(r.id, r));
    return map;
  }, [validateRulesList]);

  const formItemRules = useBlockFormRules({
    validateRuleIds: checkboxProperty?.validateRuleIds,
    validateRuleById,
  });

  const validateTrigger = useMemo(() => {
    const raw = checkboxProperty?.validateTrigger;
    if (!raw || raw.length === 0) return ["onChange"];
    const normalized = raw
      .map((t) => String(t || "").trim())
      .filter((t) => !!t);
    if (normalized.length === 0) return ["onChange"];
    const set = new Set(normalized);
    set.add("onChange");
    return Array.from(set);
  }, [checkboxProperty?.validateTrigger]);

  const direction = checkboxProperty?.orientation || "vertical";

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockForm>
          <FatForm.Item
            name={formItemName}
            label={checkboxProperty?.formItemLabel}
            initialValue={formItemInitialValue}
            validateFirst={true}
            rules={formItemRules}
            validateTrigger={validateTrigger}
          >
            <CheckboxRender
              name={checkboxProperty?.name}
              disabled={!!checkboxProperty?.disabled}
              direction={direction}
              options={options}
              onTrigger={(_: string, nextValues: unknown) => {
                handleTrigger("onClick", undefined, {
                  varName,
                  values: toDimValue(nextValues),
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

export default CheckboxWidget;
