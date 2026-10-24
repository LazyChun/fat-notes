import React from "react";
import { AutoComplete, Select, Spin } from "antd";
import { LoadingOutlined } from "@ant-design/icons";

export interface OptionSelectChoice {
  label?: string;
  value: string;
}

interface OptionSelectProps {
  multiple?: boolean;
  allowCustom?: boolean;
  loading?: boolean;
  value?: string;
  options?: OptionSelectChoice[];
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
  separator?: string;
  onChange: (value: string) => void;
}

const splitValue = (value: string | undefined, separator: string) => {
  return String(value || "")
    .split(separator)
    .map((part) => part.trim())
    .filter((part) => part !== "");
};

const buildChoices = (
  options: OptionSelectChoice[] | undefined,
  selected: string[],
) => {
  const choices: { label: string; value: string; title?: string }[] = [];
  const seen = new Set<string>();
  const push = (label: string, itemValue: string) => {
    if (!itemValue || seen.has(itemValue)) {
      return;
    }
    seen.add(itemValue);
    choices.push({
      label: label || itemValue,
      value: itemValue,
      title:
        label && label !== itemValue ? `${label} (${itemValue})` : itemValue,
    });
  };

  (options || []).forEach((option) => {
    const itemValue = String(option.value ?? "");
    if (!itemValue.trim()) {
      return;
    }
    const label = String(option.label || "").trim();
    push(label || itemValue.trim(), itemValue);
  });
  selected.forEach((item) => push(item, item));
  return choices;
};

const matchChoice = (
  input: string,
  option?: { label?: unknown; value?: unknown },
) => {
  const word = String(input || "")
    .trim()
    .toLowerCase();
  if (!word) {
    return true;
  }
  return (
    String(option?.label ?? "")
      .toLowerCase()
      .includes(word) ||
    String(option?.value ?? "")
      .toLowerCase()
      .includes(word)
  );
};

// 单选允许自定义时用输入框，键入的文字就是变量值。关闭后只能从选项里选。
const OptionSelect = (props: OptionSelectProps) => {
  const {
    multiple,
    allowCustom,
    loading,
    value,
    options,
    placeholder,
    className,
    style,
    onChange,
  } = props;
  const separator = props.separator || ",";
  const selected = multiple ? splitValue(value, separator) : [];
  const choices = buildChoices(
    options,
    multiple ? selected : value ? [value] : [],
  );

  if (!multiple && allowCustom) {
    return (
      <AutoComplete
        className={className}
        style={style}
        size="small"
        allowClear
        placeholder={placeholder}
        popupMatchSelectWidth={false}
        options={choices}
        showSearch={{ filterOption: matchChoice }}
        suffixIcon={loading ? <LoadingOutlined spin /> : null}
        notFoundContent={loading ? <Spin size="small" /> : undefined}
        value={value}
        onChange={(next) => {
          onChange(next == null ? "" : String(next));
        }}
      />
    );
  }

  return (
    <Select
      className={className}
      style={style}
      size="small"
      mode={multiple ? (allowCustom ? "tags" : "multiple") : undefined}
      allowClear
      loading={loading}
      maxTagCount={multiple ? "responsive" : undefined}
      placeholder={placeholder}
      popupMatchSelectWidth={false}
      options={choices}
      showSearch={{ filterOption: matchChoice }}
      value={multiple ? selected : value || undefined}
      onChange={(next) => {
        if (multiple) {
          const list = Array.isArray(next)
            ? next.map((item) => String(item)).filter((item) => item !== "")
            : [];
          onChange(list.join(separator));
          return;
        }
        onChange(next == null || next === "" ? "" : String(next));
      }}
    />
  );
};

export default OptionSelect;
