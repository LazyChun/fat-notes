/**
 * 可输入也可从浮层插入模板变量的输入框
 *
 * @author AgentCode
 * @date 2026-09-12
 */
import React, { useRef } from "react";
import styles from "./SelectInput.less";
import { useClickAway, useSafeState, useUpdateEffect } from "ahooks";
import classNames from "classnames";
import { TooltipPlacement } from "antd/lib/tooltip";
import { Input, InputRef, Popover } from "antd";

export interface OptionItem {
  label: string;
  value: string;
  desc: string;
}

interface SelectInputProps {
  placeholder?: string;
  value?: string;
  onUpdateValue?: (value: string) => void;
  className?: string;
  options?: OptionItem[];
  overlayClass?: string;
  onBlur?: (value: string) => void;
  placement?: TooltipPlacement;
  scrollId?: string;
  getPopupContainer?: (triggerNode: HTMLElement) => HTMLElement;
}

// 在光标处插入 {{label}} - AgentCode
const insertToken = (source: string, caret: number, token: string) => {
  const at = Number.isFinite(caret) ? caret : source.length;
  return `${source.slice(0, at)}${token}${source.slice(at)}`;
};

const SelectInput = (props: SelectInputProps) => {
  const {
    placeholder,
    value = "",
    onUpdateValue,
    options,
    onBlur,
    placement,
    scrollId,
    getPopupContainer,
    className,
    overlayClass,
  } = props;
  const [open, setOpen] = useSafeState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<InputRef>(null);

  useClickAway(() => setOpen(false), [wrapRef, panelRef]);

  useUpdateEffect(() => {
    if (!scrollId || !open) {
      return;
    }
    const scroller = document.getElementById(scrollId);
    const hide = () => setOpen(false);
    scroller?.addEventListener("scroll", hide);
    return () => scroller?.removeEventListener("scroll", hide);
  }, [scrollId, open]);

  // 选中一项后写回输入框并保持焦点 - AgentCode
  const pickOption = (item: OptionItem) => {
    const native = inputRef.current?.input;
    const caret = native?.selectionStart;
    const next = insertToken(
      value,
      typeof caret === "number" ? caret : value.length,
      `{{${item.label}}}`,
    );
    setOpen(false);
    onUpdateValue?.(next);
    native?.focus();
  };

  const menu =
    options && options.length > 0 ? (
      <div ref={panelRef}>
        {options.map((item) => (
          <div
            key={item.value || item.label}
            className={styles.item}
            onClick={() => pickOption(item)}
          >
            <span className={styles.label}>{`{{${item.label}}}`}</span>
            <div className={styles.center}></div>
            <span className={styles.desc}>{item.desc}</span>
          </div>
        ))}
      </div>
    ) : null;

  return (
    <Popover
      open={open}
      content={menu}
      placement={placement || "bottom"}
      rootClassName={classNames(styles.searchInputOverlay, overlayClass)}
      getPopupContainer={getPopupContainer}
      destroyTooltipOnHide
    >
      <div ref={wrapRef} className={classNames(className)}>
        <Input
          ref={inputRef}
          placeholder={placeholder || "value"}
          value={value}
          onChange={(e) => onUpdateValue?.(e.target.value)}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={(e) => onBlur?.(e.target.value)}
        />
      </div>
    </Popover>
  );
};

export default SelectInput;
