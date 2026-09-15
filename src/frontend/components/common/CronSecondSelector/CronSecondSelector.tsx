import React, { useMemo, useCallback } from "react";
import { Input, Select, Button, Space } from "antd";
import { useI18n } from "hooks";
import styles from "./CronSecondSelector.less";

interface CronSecondSelectorProps {
  value?: string;
  onChange: (v: string) => void;
  showTextInput?: boolean;
}

// Generate options for a range
const generateOptions = (start: number, end: number) => {
  const options = [];
  for (let i = start; i <= end; i++) {
    options.push({ value: String(i), label: String(i).padStart(2, "0") });
  }
  return options;
};

// Field options
const SECOND_OPTIONS = generateOptions(0, 59);
const MINUTE_OPTIONS = generateOptions(0, 59);
const HOUR_OPTIONS = generateOptions(0, 23);
const DAY_OPTIONS = generateOptions(1, 31);
const MONTH_OPTIONS = generateOptions(1, 12);
const WEEKDAY_OPTIONS = [
  { value: "0", label: "SUN" },
  { value: "1", label: "MON" },
  { value: "2", label: "TUE" },
  { value: "3", label: "WED" },
  { value: "4", label: "THU" },
  { value: "5", label: "FRI" },
  { value: "6", label: "SAT" },
];

// Parse cron expression to fields
const parseCron = (cron: string) => {
  const parts = cron?.split(" ") || [];
  return {
    second: parts[0] || "*",
    minute: parts[1] || "*",
    hour: parts[2] || "*",
    day: parts[3] || "*",
    month: parts[4] || "*",
    weekday: parts[5] || "*",
  };
};

// Build cron expression from fields
const buildCron = (fields: {
  second: string;
  minute: string;
  hour: string;
  day: string;
  month: string;
  weekday: string;
}) => {
  return `${fields.second} ${fields.minute} ${fields.hour} ${fields.day} ${fields.month} ${fields.weekday}`;
};

// Quick preset crons
const QUICK_PRESETS = [
  { label: "every5sec", value: "*/5 * * * * *" },
  { label: "every10sec", value: "*/10 * * * * *" },
  { label: "every30sec", value: "*/30 * * * * *" },
  { label: "everyMin", value: "0 * * * * *" },
  { label: "every5min", value: "0 */5 * * * *" },
  { label: "everyHour", value: "0 0 * * * *" },
];

// Cron expression selector with second-level precision
const CronSecondSelector = (props: CronSecondSelectorProps) => {
  const { value = "*/3 * * * * *", onChange, showTextInput = true } = props;
  const i18n = useI18n();

  const fields = useMemo(() => parseCron(value), [value]);

  // Handle field change
  const handleFieldChange = useCallback(
    (field: string, newValue: string) => {
      const newFields = { ...fields, [field]: newValue };
      onChange(buildCron(newFields));
    },
    [fields, onChange],
  );

  // Handle direct input change
  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      onChange(e.target.value);
    },
    [onChange],
  );

  // Handle quick preset
  const handlePreset = useCallback(
    (presetValue: string) => {
      onChange(presetValue);
    },
    [onChange],
  );

  // Render field options with "every" option
  const renderFieldOptions = (
    options: { value: string; label: string }[],
    showEvery = true,
    showEveryN = true,
  ) => {
    const result = [];
    if (showEvery) {
      result.push({ value: "*", label: i18n.text("common.cronSecond.every") });
    }
    if (showEveryN) {
      result.push(
        { value: "*/5", label: i18n.text("common.cronSecond.every5") },
        { value: "*/10", label: i18n.text("common.cronSecond.every10") },
        { value: "*/15", label: i18n.text("common.cronSecond.every15") },
        { value: "*/30", label: i18n.text("common.cronSecond.every30") },
      );
    }
    return [...result, ...options];
  };

  return (
    <div className={styles.container}>
      {showTextInput && (
        <Input
          className={styles.cronInput}
          size="small"
          value={value}
          onChange={handleInputChange}
          placeholder={i18n.text("common.cronSecond.placeholder")}
        />
      )}
      <div className={styles.fieldsRow}>
        <div className={styles.fieldGroup}>
          <span className={styles.fieldLabel}>
            {i18n.text("common.cronSecond.second")}
          </span>
          <Select
            size="small"
            className={styles.fieldSelect}
            value={fields.second}
            onChange={(v) => handleFieldChange("second", v)}
            options={renderFieldOptions(SECOND_OPTIONS)}
            showSearch
          />
        </div>
        <div className={styles.fieldGroup}>
          <span className={styles.fieldLabel}>
            {i18n.text("common.cronSecond.minute")}
          </span>
          <Select
            size="small"
            className={styles.fieldSelect}
            value={fields.minute}
            onChange={(v) => handleFieldChange("minute", v)}
            options={renderFieldOptions(MINUTE_OPTIONS)}
            showSearch
          />
        </div>
        <div className={styles.fieldGroup}>
          <span className={styles.fieldLabel}>
            {i18n.text("common.cronSecond.hour")}
          </span>
          <Select
            size="small"
            className={styles.fieldSelect}
            value={fields.hour}
            onChange={(v) => handleFieldChange("hour", v)}
            options={renderFieldOptions(HOUR_OPTIONS, true, false)}
            showSearch
          />
        </div>
        <div className={styles.fieldGroup}>
          <span className={styles.fieldLabel}>
            {i18n.text("common.cronSecond.day")}
          </span>
          <Select
            size="small"
            className={styles.fieldSelect}
            value={fields.day}
            onChange={(v) => handleFieldChange("day", v)}
            options={renderFieldOptions(DAY_OPTIONS, true, false)}
            showSearch
          />
        </div>
        <div className={styles.fieldGroup}>
          <span className={styles.fieldLabel}>
            {i18n.text("common.cronSecond.month")}
          </span>
          <Select
            size="small"
            className={styles.fieldSelect}
            value={fields.month}
            onChange={(v) => handleFieldChange("month", v)}
            options={renderFieldOptions(MONTH_OPTIONS, true, false)}
            showSearch
          />
        </div>
        <div className={styles.fieldGroup}>
          <span className={styles.fieldLabel}>
            {i18n.text("common.cronSecond.weekday")}
          </span>
          <Select
            size="small"
            className={styles.fieldSelect}
            value={fields.weekday}
            onChange={(v) => handleFieldChange("weekday", v)}
            options={[
              { value: "*", label: i18n.text("common.cronSecond.every") },
              ...WEEKDAY_OPTIONS,
            ]}
            showSearch
          />
        </div>
      </div>
      <div className={styles.quickButtons}>
        <Space size={4} wrap>
          {QUICK_PRESETS.map((preset) => (
            <Button
              key={preset.value}
              size="small"
              type={value === preset.value ? "primary" : "default"}
              onClick={() => handlePreset(preset.value)}
            >
              {i18n.text(`common.cronSecond.preset.${preset.label}`)}
            </Button>
          ))}
        </Space>
      </div>
    </div>
  );
};

export default CronSecondSelector;
