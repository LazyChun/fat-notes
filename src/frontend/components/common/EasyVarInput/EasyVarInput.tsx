import React, { useState, useRef } from "react";
import styles from "./EasyVarInput.less";
import { InputProps, Mentions, MentionsProps } from "antd";
import classNames from "classnames";
import { HighLightText } from "components";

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

  const options = vars
    .filter((v) =>
      v.name.toLowerCase().includes((searchText || "").toLowerCase()),
    )
    .map((v) => ({
      key: v.id,
      value: v.name,
      label: <HighLightText searchText={searchText}>{v.name}</HighLightText>,
    }));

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
          size="small"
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

  const options = vars
    .filter((v) =>
      v.name.toLowerCase().includes((searchText || "").toLowerCase()),
    )
    .map((v) => ({
      key: v.id,
      value: v.name,
      label: <HighLightText searchText={searchText}>{v.name}</HighLightText>,
    }));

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
