import React, { useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./AutoComplete.less";
import { BlockFrame } from "../";
import { FatForm, BlockForm } from "components";
import { AutoComplete as AntAutoComplete } from "antd";
import { fatStyle } from "utils";
import { isEmpty } from "lodash";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchValidateRules,
  type ValidateRuleItem,
} from "reducers/settings/componentConfSlice";
import { useBlockFormRules } from "hooks";

interface AutoCompleteProps {
  item: Block.Item;
  inConfig?: boolean;
}

const VAR_NAME_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;
const ERROR_BORDER_COLOR = "#ff4d4f";

const buildInputStyle = (
  inputStyle?: BlockOptions.InputStyle,
): React.CSSProperties => {
  const width = inputStyle?.width;
  const height = inputStyle?.height;

  const style: React.CSSProperties = {
    ...(width ? { width } : {}),
    ...(height ? { height } : {}),
    backgroundColor: inputStyle?.bgColor ?? "#ffffff",
    boxShadow: inputStyle?.showShadow ? inputStyle.shadow : undefined,
  };

  if (inputStyle?.radius) {
    const radius = fatStyle.getRadiuValues(inputStyle.radius, 6);
    style.borderTopLeftRadius = radius.topLeft;
    style.borderTopRightRadius = radius.topRight;
    style.borderBottomLeftRadius = radius.bottomLeft;
    style.borderBottomRightRadius = radius.bottomRight;
  }

  if (!isEmpty(inputStyle?.border)) {
    const border = fatStyle.getBorderValues(inputStyle.border, {
      id: "default",
      position: "all",
      width: 1,
      color: "#d9d9d9",
    });
    style.borderLeft = `${border.left.with}px solid ${border.left.color}`;
    style.borderTop = `${border.top.with}px solid ${border.top.color}`;
    style.borderRight = `${border.right.with}px solid ${border.right.color}`;
    style.borderBottom = `${border.bottom.with}px solid ${border.bottom.color}`;
  }

  return style;
};

const applyErrorBorder = (base: React.CSSProperties) => {
  const overrideOne = (border?: unknown) => {
    if (typeof border !== "string") return border;
    const parts = border.trim().split(/\s+/);
    if (parts.length < 3) return border;
    parts[parts.length - 1] = ERROR_BORDER_COLOR;
    return parts.join(" ");
  };

  const next: React.CSSProperties = { ...base };
  next.borderLeft = overrideOne(
    base.borderLeft,
  ) as React.CSSProperties["borderLeft"];
  next.borderTop = overrideOne(
    base.borderTop,
  ) as React.CSSProperties["borderTop"];
  next.borderRight = overrideOne(
    base.borderRight,
  ) as React.CSSProperties["borderRight"];
  next.borderBottom = overrideOne(
    base.borderBottom,
  ) as React.CSSProperties["borderBottom"];
  return next;
};

const normalizeAutoCompleteDisplayValue = (rawValue: unknown) => {
  if (rawValue == null) return undefined;
  if (typeof rawValue === "string") {
    const v = rawValue.trim();
    return v ? v : undefined;
  }
  if (typeof rawValue === "number") return String(rawValue);
  return undefined;
};

const coerceToOptionValue = (
  displayValue: string,
  options: { value: string | number }[],
): string | number => {
  const s = displayValue.trim();
  const hitString = options.find((o) => typeof o.value === "string" && o.value === s);
  if (hitString) return hitString.value;
  const n = Number(s);
  if (Number.isFinite(n)) {
    const hitNumber = options.find((o) => typeof o.value === "number" && o.value === n);
    if (hitNumber) return hitNumber.value;
  }
  return s;
};

interface AutoCompleteRenderProps {
  size: "small" | "middle" | "large" | undefined;
  style: React.CSSProperties;
  disabled: boolean;
  allowClear: boolean;
  placeholder?: string;
  options: { label?: string; value: string | number; disabled?: boolean }[];
  backfill?: boolean;
  defaultActiveFirstOption?: boolean;
  defaultOpen?: boolean;
  filterOption?: boolean;
  popupMatchSelectWidth?: boolean | number;
  status?: "error" | "warning";
  variant?: "outlined" | "borderless" | "filled" | "underlined";
  value?: unknown;
  onChange?: unknown;
  onBlur?: unknown;
}

const AutoCompleteRender = (props: AutoCompleteRenderProps) => {
  const {
    size,
    style,
    disabled,
    allowClear,
    placeholder,
    options,
    backfill,
    defaultActiveFirstOption,
    defaultOpen,
    filterOption,
    popupMatchSelectWidth,
    status,
    variant,
    value,
    onChange,
    onBlur,
  } = props;

  const { status: fieldStatus } = FatForm.Item.useStatus();
  const hasError = fieldStatus === "error";
  const uiStyle = hasError ? applyErrorBorder(style) : style;
  const displayValue = normalizeAutoCompleteDisplayValue(value);
  const resolvedVariant =
    variant === "underlined" ? "outlined" : (variant as "outlined" | "borderless" | "filled" | undefined);

  return (
    <div className={styles.control} style={uiStyle}>
      <AntAutoComplete
        style={{ flex: 1, minWidth: 0 }}
        size={size}
        disabled={disabled}
        allowClear={allowClear}
        placeholder={placeholder}
        options={options.map((o) => ({
          label: o.label ?? String(o.value),
          value: String(o.value),
          disabled: !!o.disabled,
        }))}
        backfill={backfill}
        defaultActiveFirstOption={defaultActiveFirstOption}
        defaultOpen={defaultOpen}
        filterOption={filterOption}
        popupMatchSelectWidth={popupMatchSelectWidth}
        status={status ?? (hasError ? "error" : undefined)}
        variant={resolvedVariant}
        value={displayValue}
        onChange={(next) => {
          const coerced = coerceToOptionValue(next, options);
          (onChange as unknown as (v: unknown) => void)?.(coerced);
        }}
        onBlur={onBlur as unknown as () => void}
      />
    </div>
  );
};

const AutoCompleteWidget = (props: AutoCompleteProps) => {
  const { item, inConfig } = props;
  const autoCompleteProperty = item.options?.autoComplete;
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
    const raw = String(autoCompleteProperty?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [autoCompleteProperty?.varName]);

  const options = useMemo(() => {
    return (autoCompleteProperty?.options || []).map((o) => ({
      label: o.label ?? String(o.value),
      value: o.value,
      disabled: !!o.disabled,
    }));
  }, [autoCompleteProperty?.options]);

  const formItemInitialValue = useMemo(() => {
    const d = autoCompleteProperty?.defaultValue;
    if (typeof d === "number") return d;
    if (typeof d === "string") return d.trim() ? d.trim() : undefined;
    return undefined;
  }, [autoCompleteProperty?.defaultValue]);

  const validateRuleById = useMemo(() => {
    const map = new Map<string, ValidateRuleItem>();
    (validateRulesList || []).forEach((r) => map.set(r.id, r));
    return map;
  }, [validateRulesList]);

  const formItemRules = useBlockFormRules({
    validateRuleIds: autoCompleteProperty?.validateRuleIds,
    validateRuleById,
  });

  const validateTrigger = useMemo(() => {
    const raw = autoCompleteProperty?.validateTrigger;
    if (!raw || raw.length === 0) return ["onChange"];
    const normalized = raw
      .map((t) => String(t || "").trim())
      .filter((t) => !!t);
    if (normalized.length === 0) return ["onChange"];
    const set = new Set(normalized);
    set.add("onChange");
    return Array.from(set);
  }, [autoCompleteProperty?.validateTrigger]);

  const style = useMemo(() => {
    return buildInputStyle(autoCompleteProperty?.inputStyle);
  }, [autoCompleteProperty?.inputStyle]);

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockForm>
          <FatForm.Item
            name={formItemName}
            label={autoCompleteProperty?.formItemLabel}
            initialValue={formItemInitialValue}
            validateFirst={true}
            style={{ flex: 1 }}
            rules={formItemRules}
            validateTrigger={validateTrigger}
          >
            <AutoCompleteRender
              size={autoCompleteProperty?.size || autoCompleteProperty?.inputStyle?.size || "middle"}
              style={style}
              disabled={!!autoCompleteProperty?.disabled}
              allowClear={!!autoCompleteProperty?.allowClear}
              placeholder={autoCompleteProperty?.placeholder || undefined}
              options={options}
              backfill={autoCompleteProperty?.backfill}
              defaultActiveFirstOption={autoCompleteProperty?.defaultActiveFirstOption}
              defaultOpen={autoCompleteProperty?.defaultOpen}
              filterOption={autoCompleteProperty?.filterOption}
              popupMatchSelectWidth={autoCompleteProperty?.popupMatchSelectWidth}
              status={autoCompleteProperty?.status}
              variant={autoCompleteProperty?.variant}
            />
          </FatForm.Item>
        </BlockForm>
      </div>
    </BlockFrame>
  );
};

export default AutoCompleteWidget;
