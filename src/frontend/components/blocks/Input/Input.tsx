import React, { useContext, useEffect, useMemo, useRef } from "react";
import classNames from "classnames";
import styles from "./Input.less";
import { BlockFrame } from "../";
import { Icon, FatForm } from "components";
import { Form, Input as AntInput, InputNumber, Space } from "antd";
import { BlockFormContext } from "contexts";
import {
  getPendingBlockInputFill,
  subscribeBlockInputFill,
} from "@/utils/blockInputFill";
import { IconType } from "enums";
import { fatStyle, time } from "utils";
import { isEmpty } from "lodash";
import * as AntIcons from "@ant-design/icons";
import { useTriggerBlockActions, useBlockFormRules } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchIcons,
  fetchValidateRules,
  type IconItem,
  type ValidateRuleItem,
} from "reducers/settings/componentConfSlice";
import dayjs from "dayjs";

interface InputProps {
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

interface InputRenderProps {
  inputType: string;
  size: "small" | "middle" | "large" | undefined;
  style: React.CSSProperties;
  inputProperty: BlockOptions.Input | undefined;
  commonProps: {
    disabled: boolean;
    readOnly: boolean;
    allowClear: boolean;
    placeholder: string | undefined;
  };
  prefix: React.ReactNode;
  suffix: React.ReactNode;
  value?: unknown;
  onChange?: unknown;
  onBlur?: unknown;
  onTrigger?: unknown;
}

const InputRender = (props: InputRenderProps) => {
  const {
    inputType,
    size,
    style,
    inputProperty,
    commonProps,
    prefix,
    suffix,
    value: rawValue,
    onChange,
    onBlur,
    onTrigger,
  } = props;
  const { status } = FatForm.Item.useStatus();
  const hasError = status === "error";
  const uiStyle = hasError ? applyErrorBorder(style) : style;

  if (inputType === "number") {
    const value =
      typeof rawValue === "number"
        ? rawValue
        : rawValue == null
          ? null
          : Number.isFinite(Number(rawValue))
            ? Number(rawValue)
            : null;
    const numberInput = (
      <InputNumber
        size={size}
        style={uiStyle}
        min={inputProperty?.min}
        max={inputProperty?.max}
        step={inputProperty?.step}
        placeholder={commonProps.placeholder}
        disabled={commonProps.disabled}
        readOnly={commonProps.readOnly}
        status={hasError ? "error" : undefined}
        value={value}
        onChange={(val) => {
          (onChange as unknown as (v: unknown) => void)?.(val);
          (onTrigger as unknown as (trigger: string, v: unknown) => void)?.(
            "onChange",
            val,
          );
        }}
        onBlur={(e) => {
          (onBlur as unknown as (ev: unknown) => void)?.(e);
          (onTrigger as unknown as (trigger: string, v: unknown) => void)?.(
            "onBlur",
            value,
          );
        }}
      />
    );
    if (prefix || suffix) {
      return (
        <Space.Compact size={size} block>
          {prefix ? <Space.Addon>{prefix}</Space.Addon> : null}
          {numberInput}
          {suffix ? <Space.Addon>{suffix}</Space.Addon> : null}
        </Space.Compact>
      );
    }
    return numberInput;
  }

  if (inputType === "textarea") {
    const value =
      typeof rawValue === "string"
        ? rawValue
        : rawValue == null
          ? undefined
          : String(rawValue);
    return (
      <AntInput.TextArea
        size={size}
        style={uiStyle}
        rows={inputProperty?.rows}
        minLength={inputProperty?.minLength}
        maxLength={inputProperty?.maxLength}
        showCount={!!inputProperty?.showCount}
        placeholder={commonProps.placeholder}
        disabled={commonProps.disabled}
        readOnly={commonProps.readOnly}
        allowClear={commonProps.allowClear}
        status={hasError ? "error" : undefined}
        value={value}
        onChange={(e) => {
          (
            onChange as unknown as (ev: React.ChangeEvent<HTMLTextAreaElement>) => void
          )?.(e);
          (onTrigger as unknown as (trigger: string, v: unknown) => void)?.(
            "onChange",
            e.target.value,
          );
        }}
        onBlur={(e) => {
          (onBlur as unknown as (ev: unknown) => void)?.(e);
          (onTrigger as unknown as (trigger: string, v: unknown) => void)?.(
            "onBlur",
            (e as React.FocusEvent<HTMLTextAreaElement>).target.value,
          );
        }}
      />
    );
  }

  const value =
    typeof rawValue === "string"
      ? rawValue
      : rawValue == null
        ? undefined
        : String(rawValue);
  return (
    <AntInput
      size={size}
      style={uiStyle}
      minLength={inputProperty?.minLength}
      maxLength={inputProperty?.maxLength}
      showCount={!!inputProperty?.showCount}
      prefix={prefix}
      suffix={suffix}
      placeholder={commonProps.placeholder}
      disabled={commonProps.disabled}
      readOnly={commonProps.readOnly}
      allowClear={commonProps.allowClear}
      status={hasError ? "error" : undefined}
      value={value}
      onChange={(e) => {
        (
          onChange as unknown as (ev: React.ChangeEvent<HTMLInputElement>) => void
        )?.(e);
        (onTrigger as unknown as (trigger: string, v: unknown) => void)?.(
          "onChange",
          e.target.value,
        );
      }}
      onBlur={(e) => {
        (onBlur as unknown as (ev: unknown) => void)?.(e);
        (onTrigger as unknown as (trigger: string, v: unknown) => void)?.(
          "onBlur",
          (e as React.FocusEvent<HTMLInputElement>).target.value,
        );
      }}
    />
  );
};

const Input = (props: InputProps) => {
  const { item, inConfig } = props;
  const inputProperty = item.options?.input;
  const dispatch = useAppDispatch();
  const {
    icons,
    didLoadIcons,
    loadingIcons,
    validateRules: validateRulesList,
    didLoadValidateRules,
    loadingValidateRules,
  } = useAppSelector((s) => s.componentConf);

  const size = inputProperty?.inputStyle?.size || "middle";
  const inputType = inputProperty?.inputType || "text";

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
    return {
      disabled: !!inputProperty?.disabled,
      readOnly: !!inputProperty?.readOnly,
      allowClear: !!inputProperty?.allowClear,
      placeholder: inputProperty?.placeholder || undefined,
    };
  }, [
    inputProperty?.allowClear,
    inputProperty?.disabled,
    inputProperty?.placeholder,
    inputProperty?.readOnly,
  ]);

  const style = useMemo(() => {
    return buildInputStyle(inputProperty?.inputStyle);
  }, [inputProperty?.inputStyle]);

  const prefix = useMemo(() => {
    const res = renderAffix(inputProperty?.prefix);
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
  }, [icons, inputProperty?.prefix]);

  const suffix = useMemo(() => {
    const res = renderAffix(inputProperty?.suffix);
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
  }, [icons, inputProperty?.suffix]);

  const formItemName = useMemo(() => {
    const raw = String(inputProperty?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [inputProperty?.varName]);

  const varName = useMemo(() => {
    const raw = String(inputProperty?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [inputProperty?.varName]);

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

  const validateRuleById = useMemo(() => {
    const map = new Map<string, ValidateRuleItem>();
    (validateRulesList || []).forEach((r) => map.set(r.id, r));
    return map;
  }, [validateRulesList]);

  const formItemInitialValue = useMemo(() => {
    const d = inputProperty?.defaultValue;
    if (inputType === "number") {
      if (typeof d === "number") return d;
      if (typeof d === "string") {
        const v = d.trim();
        if (!v) return undefined;
        const n = Number(v);
        return Number.isFinite(n) ? n : undefined;
      }
      return undefined;
    }
    if (typeof d === "string") return d;
    if (typeof d === "number") return String(d);
    return undefined;
  }, [inputProperty?.defaultValue, inputType]);

  const formItemRules = useBlockFormRules({
    validateRuleIds: inputProperty?.validateRuleIds,
    validateRuleById,
  });

  const validateTrigger = useMemo(() => {
    const raw = inputProperty?.validateTrigger;
    if (!raw || raw.length === 0) return ["onChange"];
    const normalized = raw
      .map((t) => String(t || "").trim())
      .filter((t) => !!t);
    if (normalized.length === 0) return ["onChange"];
    return Array.from(new Set(normalized));
  }, [inputProperty?.validateTrigger]);

  const parentForm = useContext(BlockFormContext)?.form;
  const [ownForm] = Form.useForm();
  const form = parentForm || ownForm;
  const appliedFillNonceRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (inConfig) return;
    const applyFill = (req: { blockId: string; value: string; nonce: number } | null) => {
      if (!req || req.blockId !== item.id) return;
      if (appliedFillNonceRef.current === req.nonce) return;
      appliedFillNonceRef.current = req.nonce;
      const raw = String(req.value ?? "");
      const next =
        inputType === "number" &&
        raw.trim() !== "" &&
        Number.isFinite(Number(raw))
          ? Number(raw)
          : raw;
      form.setFieldsValue({ [formItemName]: next });
      rootRef.current?.scrollIntoView({ block: "center", inline: "nearest" });
      void handleTrigger("onChange", undefined, {
        varName,
        value: toDimValue(next),
        triggerDate: dayjs().format(time.TIME_FORMAT),
      });
    };
    applyFill(getPendingBlockInputFill(item.id));
    return subscribeBlockInputFill(applyFill);
  }, [form, formItemName, handleTrigger, inConfig, inputType, item.id, varName]);

  const formFields = (
    <FatForm.Item
      name={formItemName}
      label={inputProperty?.formItemLabel}
      initialValue={formItemInitialValue}
      validateFirst={true}
      rules={formItemRules}
      validateTrigger={validateTrigger}
    >
      <InputRender
        inputType={inputType}
        size={size}
        style={style}
        inputProperty={inputProperty}
        commonProps={commonProps}
        prefix={prefix}
        suffix={suffix}
        onTrigger={(trigger: string, nextValue: unknown) => {
          handleTrigger(trigger, undefined, {
            varName,
            value: toDimValue(nextValue),
            triggerDate: dayjs().format(time.TIME_FORMAT),
          });
        }}
      />
    </FatForm.Item>
  );

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div ref={rootRef} className={classNames(styles.container)}>
        {parentForm ? (
          formFields
        ) : (
          <Form form={ownForm} style={{ width: "100%" }}>
            {formFields}
          </Form>
        )}
      </div>
    </BlockFrame>
  );
};

export default Input;
