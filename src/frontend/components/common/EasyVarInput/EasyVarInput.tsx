import React, { useState, useRef } from "react";
import styles from "./EasyVarInput.less";
import { InputProps, Mentions, MentionsProps } from "antd";
import classNames from "classnames";
import { HighLightText } from "components";
import { matchPinyin } from "@/utils/pinyinMatch";
import SystemVarMark from "../SystemVarMark/SystemVarMark";

const toMentionOptions = (vars: LogicFlow.VarItem[], searchText: string) => {
  const normal: LogicFlow.VarItem[] = [];
  const system: LogicFlow.VarItem[] = [];
  vars.forEach((item) => {
    if (!matchPinyin(item.name, searchText || "")) {
      return;
    }
    if (item.system) {
      system.push(item);
    } else {
      normal.push(item);
    }
  });
  return normal.concat(system).map((item) => ({
    key: item.system ? `system:${item.id}` : item.id,
    value: item.name,
    label: (
      <span className={styles.optionLabel}>
        <HighLightText searchText={searchText}>{item.name}</HighLightText>
        {item.system ? <SystemVarMark /> : null}
      </span>
    ),
  }));
};

export interface EasyVarInputProps extends Omit<
  MentionsProps,
  "options" | "value" | "onChange" | "prefix" | "split" | "validateSearch"
> {
  vars: LogicFlow.VarItem[];
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  size?: InputProps["size"];
  prefix?: React.ReactNode;
}

const EasyVarInput = (props: EasyVarInputProps) => {
  const {
    vars = [],
    value,
    onChange,
    size,
    prefix,
    className,
    onSearch,
    onSelect,
    ...restProps
  } = props;
  const [searchText, setSearchText] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const options = toMentionOptions(vars, searchText);

  const handleSearch: MentionsProps["onSearch"] = (text, prefix) => {
    setSearchText(text);
    onSearch?.(text, prefix);
  };

  const handleSelect: MentionsProps["onSelect"] = (option, prefix) => {
    setSearchText("");
    onSelect?.(option, prefix);
  };

  const handleChange: MentionsProps["onChange"] = (nextValue) => {
    const syntheticEvent = {
      target: { value: nextValue },
    } as unknown as React.ChangeEvent<HTMLInputElement>;
    onChange?.(syntheticEvent);
  };

  const sizeClassName =
    size === "small"
      ? "ant-input-sm"
      : size === "large"
        ? "ant-input-lg"
        : undefined;

  return (
    <div ref={containerRef} className={styles.wrapper}>
      <div
        className={classNames(styles.affixWrapper, prefix && styles.hasPrefix)}
      >
        {prefix && (
          <div className={styles.prefix} aria-hidden="true">
            {prefix}
          </div>
        )}
        <Mentions
          size={size || "small"}
          {...restProps}
          value={value}
          prefix="$"
          split=""
          validateSearch={(text) => !/[\s]/.test(text)}
          autoSize={restProps.autoSize ?? { minRows: 1, maxRows: 1 }}
          options={options}
          onSearch={handleSearch}
          onSelect={handleSelect}
          onChange={handleChange}
          getPopupContainer={() => containerRef.current || document.body}
          className={classNames(styles.container, sizeClassName, className)}
        />
      </div>
    </div>
  );
};

interface VarTextAreaProps extends Omit<
  MentionsProps,
  "options" | "value" | "onChange" | "prefix" | "split" | "validateSearch"
> {
  vars: LogicFlow.VarItem[];
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
}

const TextArea = (props: VarTextAreaProps) => {
  const {
    vars = [],
    value,
    onChange,
    className,
    onSearch,
    onSelect,
    ...restProps
  } = props;
  const [searchText, setSearchText] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const options = toMentionOptions(vars, searchText);

  const handleSearch: MentionsProps["onSearch"] = (text, prefix) => {
    setSearchText(text);
    onSearch?.(text, prefix);
  };

  const handleSelect: MentionsProps["onSelect"] = (option, prefix) => {
    setSearchText("");
    onSelect?.(option, prefix);
  };

  const handleChange: MentionsProps["onChange"] = (nextValue) => {
    const syntheticEvent = {
      target: { value: nextValue },
    } as unknown as React.ChangeEvent<HTMLTextAreaElement>;
    onChange?.(syntheticEvent);
  };

  return (
    <div ref={containerRef} className={styles.wrapper}>
      <Mentions
        size="small"
        {...restProps}
        value={value}
        prefix="$"
        split=""
        validateSearch={(text) => !/[\s]/.test(text)}
        options={options}
        onSearch={handleSearch}
        onSelect={handleSelect}
        onChange={handleChange}
        getPopupContainer={() => containerRef.current || document.body}
        className={classNames(styles.container, className)}
      />
    </div>
  );
};

EasyVarInput.TextArea = TextArea;

export default EasyVarInput;
