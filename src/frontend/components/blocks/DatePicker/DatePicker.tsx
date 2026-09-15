/*
 * @Author: zhangchun
 * @Date: 2026-09-15 23:00:13
 * @Last Modified by:   zhangchun
 * @Last Modified time: 2026-09-15 23:00:13
 */
import React, { useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./DatePicker.less";
import { BlockFrame } from "../";
import { DatePicker as AntDatePicker } from "antd";
import { FatForm, BlockForm } from "components";
import dayjs, { Dayjs } from "dayjs";
import { useBlockFormRules } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchValidateRules,
  type ValidateRuleItem,
} from "reducers/settings/componentConfSlice";

interface DatePickerProps {
  item: Block.Item;
  inConfig?: boolean;
}

const VAR_NAME_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

const parseDayjs = (raw?: unknown): Dayjs | undefined => {
  if (raw == null) return undefined;
  if (dayjs.isDayjs(raw)) {
    return raw.isValid() ? raw : undefined;
  }
  if (raw instanceof Date) {
    const d = dayjs(raw);
    return d.isValid() ? d : undefined;
  }
  if (typeof raw === "number") {
    const d = dayjs(raw);
    return d.isValid() ? d : undefined;
  }
  if (typeof raw === "string") {
    const v = raw.trim();
    if (!v) return undefined;
    const d = dayjs(v);
    if (d.isValid()) return d;
    const ms = Date.parse(v);
    if (!Number.isFinite(ms)) return undefined;
    const fromDate = dayjs(new Date(ms));
    return fromDate.isValid() ? fromDate : undefined;
  }
  return undefined;
};

const DatePicker = (props: DatePickerProps) => {
  const { item, inConfig } = props;
  const datePickerProperty = item.options?.datePicker;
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
    const raw = String(datePickerProperty?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [datePickerProperty?.varName]);

  const validateRuleById = useMemo(() => {
    const map = new Map<string, ValidateRuleItem>();
    (validateRulesList || []).forEach((r) => map.set(r.id, r));
    return map;
  }, [validateRulesList]);

  const formItemRules = useBlockFormRules({
    validateRuleIds: datePickerProperty?.validateRuleIds,
    validateRuleById,
  });

  const validateTrigger = useMemo(() => {
    const raw = datePickerProperty?.validateTrigger;
    if (!raw || raw.length === 0) return ["onChange"];
    const normalized = raw
      .map((t) => String(t || "").trim())
      .filter((t) => !!t);
    if (normalized.length === 0) return ["onChange"];
    return Array.from(new Set(normalized));
  }, [datePickerProperty?.validateTrigger]);

  const minDate = useMemo(() => {
    return parseDayjs(datePickerProperty?.minDate);
  }, [datePickerProperty?.minDate]);

  const maxDate = useMemo(() => {
    return parseDayjs(datePickerProperty?.maxDate);
  }, [datePickerProperty?.maxDate]);

  const disabledDate = useMemo(() => {
    if (!minDate && !maxDate) return undefined;
    return (current: Dayjs) => {
      if (!current || !current.isValid()) return false;
      const ts = current.valueOf();
      if (minDate && ts < minDate.valueOf()) return true;
      if (maxDate && ts > maxDate.valueOf()) return true;
      return false;
    };
  }, [maxDate, minDate]);

  const presets = useMemo(() => {
    const rawPresets = datePickerProperty?.presets;
    if (!rawPresets || rawPresets.length === 0) return undefined;
    const mapped = rawPresets
      .map((p) => {
        const value = parseDayjs(p?.value);
        if (!value) return null;
        return { label: p.label, value };
      })
      .filter((p): p is NonNullable<typeof p> => !!p);
    return mapped.length ? mapped : undefined;
  }, [datePickerProperty?.presets]);

  const formItemInitialValue = useMemo(() => {
    return parseDayjs(datePickerProperty?.defaultValue);
  }, [datePickerProperty?.defaultValue]);

  const antdVariant = useMemo(() => {
    const v = datePickerProperty?.variant;
    if (v === "underlined") return "outlined";
    return v as "outlined" | "filled" | "borderless" | undefined;
  }, [datePickerProperty?.variant]);

  const { status } = FatForm.Item.useStatus();
  const hasError = status === "error";

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockForm>
          <FatForm.Item
            name={formItemName}
            label={datePickerProperty?.formItemLabel}
            initialValue={formItemInitialValue}
            validateFirst={true}
            rules={formItemRules}
            validateTrigger={validateTrigger}
          >
            <AntDatePicker
              style={{ width: "100%" }}
              disabled={!!datePickerProperty?.disabled}
              allowClear={datePickerProperty?.allowClear ?? true}
              placeholder={datePickerProperty?.placeholder || undefined}
              size={datePickerProperty?.size}
              variant={antdVariant}
              picker={datePickerProperty?.picker as unknown as "date"}
              format={datePickerProperty?.format as unknown as string}
              defaultOpen={!!datePickerProperty?.defaultOpen}
              placement={
                datePickerProperty?.placement as unknown as "bottomLeft"
              }
              showTime={
                datePickerProperty?.showTime as unknown as React.ComponentProps<
                  typeof AntDatePicker
                >["showTime"]
              }
              presets={presets}
              inputReadOnly={!!datePickerProperty?.inputReadOnly}
              needConfirm={!!datePickerProperty?.needConfirm}
              disabledDate={disabledDate}
              status={hasError ? "error" : datePickerProperty?.status}
            />
          </FatForm.Item>
        </BlockForm>
      </div>
    </BlockFrame>
  );
};

export default DatePicker;
