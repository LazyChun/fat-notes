import React, { useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./MulitSelect.less";
import { BlockFrame } from "../";
import { Icon, FatForm, BlockForm } from "components";
import { Select as AntSelect } from "antd";
import { IconType } from "enums";
import { fatStyle, time } from "utils";
import { isEmpty } from "lodash";
import * as AntIcons from "@ant-design/icons";
import { useI18n, useTriggerBlockActions, useBlockFormRules } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchIcons,
  fetchValidateRules,
  type IconItem,
  type ValidateRuleItem,
} from "reducers/settings/componentConfSlice";
import dayjs from "dayjs";

interface MulitSelectProps {
  item: Block.Item;
  inConfig?: boolean;
}

const renderAffix = (raw?: string) => {
  const v = String(raw || "").trim();
  if (!v) return undefined;
  const iconPrefix = "[icon]";
  if (v.startsWith(iconPrefix)) {
    const iconName = v.slice(iconPrefix.length).trim();
    if (!iconName) return undefined;
    return { iconName };
  }
  return v;
};

const iconTypeValues = Object.values(IconType) as string[];

const antIconMap = AntIcons as unknown as Record<
  string,
  React.ComponentType<{ style?: React.CSSProperties }>
>;

const renderIconItem = (item: IconItem) => {
  if (item.icon) {
    return (
      <span
        style={{
          display: "inline-flex",
          width: 16,
          height: 16,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
        dangerouslySetInnerHTML={{ __html: item.icon }}
      />
    );
  }
  if (item.iconType === "builtin") {
    const C = antIconMap[item.name];
    if (!C) return undefined;
    return <C style={{ fontSize: 14 }} />;
  }
  return undefined;
};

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

const VAR_NAME_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;
const ERROR_BORDER_COLOR = "#ff4d4f";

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

const normalizeMultiSelectValue = (
  rawValue: unknown,
  options: { label: string; value: string | number; disabled?: boolean }[],
) => {
  if (!Array.isArray(rawValue)) return [];

  const normalized = rawValue
    .map((v) => {
      if (v == null) return undefined;

      if (typeof v === "string") {
        const s = v.trim();
        if (!s) return undefined;
        if (options.some((o) => o.value === s)) return s;
        const n = Number(s);
        if (Number.isFinite(n) && options.some((o) => o.value === n)) return n;
        return s;
      }

      if (typeof v === "number") {
        if (options.some((o) => o.value === v)) return v;
        const s = String(v);
        if (options.some((o) => o.value === s)) return s;
        return v;
      }

      return undefined;
    })
    .filter((v): v is string | number => v !== undefined);

  return normalized;
};

interface MulitSelectRenderProps {
  size: "small" | "middle" | "large" | undefined;
  style: React.CSSProperties;
  disabled: boolean;
  allowClear: boolean;
  placeholder?: string;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  options: { label: string; value: string | number; disabled?: boolean }[];
  value?: unknown;
  onChange?: unknown;
  onBlur?: unknown;
  onTrigger?: unknown;
}

const MulitSelectRender = (props: MulitSelectRenderProps) => {
  const {
    size,
    style,
    disabled,
    allowClear,
    placeholder,
    prefix,
    suffix,
    options,
    value,
    onChange,
    onBlur,
    onTrigger,
  } = props;
  const { status } = FatForm.Item.useStatus();
  const hasError = status === "error";
  const uiStyle = hasError ? applyErrorBorder(style) : style;
  const normalizedValue = normalizeMultiSelectValue(value, options);
  return (
    <div className={styles.control} style={uiStyle}>
      <AntSelect
        mode="multiple"
        style={{ flex: 1, minWidth: 0 }}
        size={size}
        prefix={prefix}
        suffixIcon={suffix}
        disabled={disabled}
        allowClear={allowClear}
        placeholder={placeholder}
        options={options}
        status={hasError ? "error" : undefined}
        value={normalizedValue as never}
        onChange={(next) => {
          const normalizedNext = normalizeMultiSelectValue(next, options);
          const formValue = normalizedNext.length ? normalizedNext : undefined;
          (onChange as unknown as (v: unknown) => void)?.(formValue);
          (onTrigger as unknown as (trigger: string, v: unknown) => void)?.(
            "onChange",
            normalizedNext,
          );
        }}
        onSelect={(next) => {
          (onTrigger as unknown as (trigger: string, v: unknown) => void)?.(
            "onSelect",
            next,
          );
        }}
        onBlur={(e) => {
          (onBlur as unknown as (ev: unknown) => void)?.(e);
          (onTrigger as unknown as (trigger: string, v: unknown) => void)?.(
            "onBlur",
            normalizedValue,
          );
        }}
      />
    </div>
  );
};

const MulitSelect = (props: MulitSelectProps) => {
  const { item, inConfig } = props;
  const selectProperty = item.options?.mulitSelect;
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const {
    icons,
    didLoadIcons,
    loadingIcons,
    validateRules: validateRulesList,
    didLoadValidateRules,
    loadingValidateRules,
  } = useAppSelector((s) => s.componentConf);

  const size = selectProperty?.inputStyle?.size || "middle";

  useEffect(() => {
    if (didLoadIcons) return;
    if (loadingIcons) return;
    dispatch(fetchIcons());
  }, [didLoadIcons, dispatch, loadingIcons]);

  useEffect(() => {
    if (didLoadValidateRules) return;
    if (loadingValidateRules) return;
    dispatch(fetchValidateRules());
  }, [didLoadValidateRules, dispatch, loadingValidateRules]);

  const commonProps = useMemo(() => {
    const placeholderRaw = String(selectProperty?.placeholder ?? "").trim();
    return {
      disabled: !!selectProperty?.disabled || !!selectProperty?.readOnly,
      allowClear: !!selectProperty?.allowClear,
      placeholder:
        placeholderRaw || i18n.text("common.select.placeohoder") || undefined,
    };
  }, [
    selectProperty?.allowClear,
    selectProperty?.disabled,
    selectProperty?.placeholder,
    selectProperty?.readOnly,
    i18n,
  ]);

  const style = useMemo(() => {
    return buildInputStyle(selectProperty?.inputStyle);
  }, [selectProperty?.inputStyle]);

  const prefix = useMemo(() => {
    const res = renderAffix(selectProperty?.prefix);
    if (!res) return undefined;
    if (typeof res === "string") return res;
    const hitByName = (icons || []).find((it) => it.name === res.iconName);
    if (hitByName) return renderIconItem(hitByName);
    const hitById = (icons || []).find((it) => it.id === res.iconName);
    if (hitById) return renderIconItem(hitById);
    if (iconTypeValues.includes(res.iconName)) {
      return <Icon type={res.iconName as IconType} size={14} />;
    }
    return undefined;
  }, [icons, selectProperty?.prefix]);

  const suffix = useMemo(() => {
    const res = renderAffix(selectProperty?.suffix);
    if (!res) return undefined;
    if (typeof res === "string") return res;
    const hitByName = (icons || []).find((it) => it.name === res.iconName);
    if (hitByName) return renderIconItem(hitByName);
    const hitById = (icons || []).find((it) => it.id === res.iconName);
    if (hitById) return renderIconItem(hitById);
    if (iconTypeValues.includes(res.iconName)) {
      return <Icon type={res.iconName as IconType} size={14} />;
    }
    return undefined;
  }, [icons, selectProperty?.suffix]);

  const formItemName = useMemo(() => {
    const raw = String(selectProperty?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [selectProperty?.varName]);

  const varName = useMemo(() => {
    const raw = String(selectProperty?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [selectProperty?.varName]);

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

  const validateRuleById = useMemo(() => {
    const map = new Map<string, ValidateRuleItem>();
    (validateRulesList || []).forEach((r) => map.set(r.id, r));
    return map;
  }, [validateRulesList]);

  const formItemInitialValue = useMemo(() => {
    const d = selectProperty?.defaultValue;
    if (!Array.isArray(d)) return undefined;
    const normalized = d.filter(
      (v): v is string | number =>
        typeof v === "string" || typeof v === "number",
    );
    return normalized.length ? normalized : undefined;
  }, [selectProperty?.defaultValue]);

  const formItemRules = useBlockFormRules({
    validateRuleIds: selectProperty?.validateRuleIds,
    validateRuleById,
  });

  const validateTrigger = useMemo(() => {
    const raw = selectProperty?.validateTrigger;
    if (!raw || raw.length === 0) return ["onChange"];
    const normalized = raw
      .map((t) => String(t || "").trim())
      .filter((t) => !!t);
    if (normalized.length === 0) return ["onChange"];
    const set = new Set(normalized);
    set.add("onChange");
    return Array.from(set);
  }, [selectProperty?.validateTrigger]);

  const options = useMemo(() => {
    return (selectProperty?.options || []).map((o) => ({
      label: o.label,
      value: o.value,
      disabled: !!o.disabled,
    }));
  }, [selectProperty?.options]);

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockForm>
          <FatForm.Item
            name={formItemName}
            label={selectProperty?.formItemLabel}
            initialValue={formItemInitialValue}
            validateFirst={true}
            rules={formItemRules}
            validateTrigger={validateTrigger}
          >
            <MulitSelectRender
              size={size}
              style={style}
              disabled={commonProps.disabled}
              allowClear={commonProps.allowClear}
              placeholder={commonProps.placeholder}
              prefix={prefix}
              suffix={suffix}
              options={options}
              onTrigger={(trigger: string, nextValue: unknown) => {
                handleTrigger(trigger, undefined, {
                  varName,
                  values: toDimValue(nextValue),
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

export default MulitSelect;
