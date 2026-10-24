import React from "react";
import { Select } from "antd";
import { useSafeState } from "ahooks";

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
  typed: string,
) => {
  const choices: { label: string; value: string; title?: string }[] = [];
  const seen = new Set<string>();
  const push = (label: string, itemValue: string, front?: boolean) => {
    if (!itemValue || seen.has(itemValue)) {
      return;
    }
    seen.add(itemValue);
    const item = {
      label: label || itemValue,
      value: itemValue,
      title:
        label && label !== itemValue ? `${label} (${itemValue})` : itemValue,
    };
    if (front) {
      choices.unshift(item);
      return;
    }
    choices.push(item);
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
  if (typed && !seen.has(typed)) {
    push(typed, typed, true);
  }
  return choices;
};

// 单选、多选都用下拉选择。允许自定义时，单选把正在输入的文本收成一个可点的选项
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
  const [keyword, setKeyword] = useSafeState("");
  const selected = multiple ? splitValue(value, separator) : [];
  const typed = allowCustom && !multiple ? keyword.trim() : "";
  const choices = buildChoices(
    options,
    multiple ? selected : value ? [value] : [],
    typed,
  );

  return (
    <Select
      className={className}
      style={style}
      size="small"
      mode={multiple ? (allowCustom ? "tags" : "multiple") : undefined}
      allowClear
      showSearch
      loading={loading}
      maxTagCount={multiple ? "responsive" : undefined}
      placeholder={placeholder}
      popupMatchSelectWidth={false}
      options={choices}
      filterOption={(input, option) => {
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
      }}
      onSearch={
        allowCustom && !multiple ? (next) => setKeyword(next) : undefined
      }
      value={multiple ? selected : value || undefined}
      onChange={(next) => {
        setKeyword("");
        if (multiple) {
          const list = Array.isArray(next)
            ? next.map((item) => String(item)).filter((item) => item !== "")
            : [];
          onChange(list.join(separator));
          return;
        }
        onChange(next == null || next === "" ? "" : String(next));
      }}
      onOpenChange={(open) => {
        if (!open) {
          setKeyword("");
        }
      }}
    />
  );
};

export default OptionSelect;
