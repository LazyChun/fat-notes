import React from "react";
import { Button, Input, InputNumber, Select, Switch } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { basic } from "utils";
import styles from "./VariableDataConfig.less";

const CONTROLS: BlockOptions.VariableControl[] = [
  "text",
  "number",
  "select",
  "multiSelect",
];

const NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

const formatOptions = (options?: BlockOptions.VariableOption[]) => {
  return (options || [])
    .map((option) =>
      !option.value || option.label === option.value
        ? option.label
        : `${option.label}|${option.value}`,
    )
    .join("\n");
};

const parseOptions = (text: string): BlockOptions.VariableOption[] => {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => !!line)
    .map((line) => {
      const [labelRaw, valueRaw] = line.split("|");
      const label = (labelRaw || "").trim();
      const value = (valueRaw || label).trim();
      return { id: basic.uuid(), label, value };
    });
};

const normalizeName = (
  raw: string,
  selfId: string,
  items: BlockOptions.VariableItem[],
) => {
  let name = String(raw || "")
    .trim()
    .replace(/[^A-Za-z0-9_]/g, "");
  if (!name) {
    name = "value";
  }
  if (/^[0-9]/.test(name)) {
    name = `_${name}`;
  }
  const used = new Set(
    items.filter((item) => item.id !== selfId).map((item) => item.name),
  );
  if (!used.has(name)) {
    return name;
  }
  let index = 2;
  while (used.has(`${name}_${index}`)) {
    index += 1;
  }
  return `${name}_${index}`;
};

const readMulti = (value?: string) => {
  return String(value || "")
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "");
};

const VariableDataConfig = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const variable = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.variable,
  );
  const items = variable?.items || [];

  const updateCard = (patch: Partial<BlockOptions.VariableCard>) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.variable",
        value: {
          applyMode: "instant",
          items: [],
          ...variable,
          ...patch,
        },
      }),
    );
  };

  const updateItem = (
    itemId: string,
    patch: Partial<BlockOptions.VariableItem>,
  ) => {
    updateCard({
      items: items.map((item) =>
        item.id === itemId ? { ...item, ...patch } : item,
      ),
    });
  };

  const addItem = () => {
    updateCard({
      items: items.concat({
        id: basic.uuid(),
        name: normalizeName("value", "", items),
        label: "",
        control: "select",
        placeholder: "",
        defaultValue: "",
        options: [],
        allowCustom: true,
      }),
    });
  };

  return (
    <div className={styles.container}>
      <p className={styles.hint}>{i18n.text("block.variable.config.hint")}</p>
      <div className={styles.toolbar}>
        <div className={styles.field}>
          <span className={styles.label}>
            {i18n.text("block.filter.config.applyMode")}
          </span>
          <Select
            size="small"
            style={{ width: 180 }}
            value={variable?.applyMode || "instant"}
            options={[
              {
                value: "instant",
                label: i18n.text("block.filter.config.applyMode.instant"),
              },
              {
                value: "manual",
                label: i18n.text("block.filter.config.applyMode.manual"),
              },
            ]}
            onChange={(value) => updateCard({ applyMode: value })}
          />
        </div>
        <Button size="small" type="primary" onClick={addItem}>
          {i18n.text("block.variable.config.add")}
        </Button>
      </div>
      {items.length === 0 ? (
        <div className={styles.empty}>
          {i18n.text("block.variable.config.empty")}
        </div>
      ) : (
        items.map((item) => (
          <VariableRow
            key={item.id}
            item={item}
            invalid={!NAME_RE.test(item.name || "")}
            duplicate={items.some(
              (other) =>
                other.id !== item.id && other.name && other.name === item.name,
            )}
            onChange={(patch) => updateItem(item.id, patch)}
            onBlurName={() =>
              updateItem(item.id, {
                name: normalizeName(item.name, item.id, items),
              })
            }
            onDelete={() =>
              updateCard({
                items: items.filter((current) => current.id !== item.id),
              })
            }
          />
        ))
      )}
    </div>
  );
};

interface VariableRowProps {
  item: BlockOptions.VariableItem;
  invalid: boolean;
  duplicate: boolean;
  onChange: (patch: Partial<BlockOptions.VariableItem>) => void;
  onBlurName: () => void;
  onDelete: () => void;
}

const VariableRow = (props: VariableRowProps) => {
  const { item, invalid, duplicate, onChange, onBlurName, onDelete } = props;
  const i18n = useI18n();
  const control = item.control || "text";
  const choice = control === "select" || control === "multiSelect";
  const options = item.options || [];

  const renderDefault = () => {
    if (control === "multiSelect") {
      return (
        <Select
          size="small"
          style={{ width: 220 }}
          mode={item.allowCustom !== false ? "tags" : "multiple"}
          allowClear
          placeholder={i18n.text("block.variable.config.defaultValue")}
          options={options
            .filter((option) => option.value)
            .map((option) => ({
              label: option.label || option.value,
              value: option.value,
            }))}
          value={readMulti(item.defaultValue)}
          onChange={(next) =>
            onChange({ defaultValue: (next || []).join(",") })
          }
        />
      );
    }
    if (control === "number") {
      return (
        <InputNumber
          size="small"
          style={{ width: 160 }}
          controls={false}
          placeholder={i18n.text("block.variable.config.defaultValue")}
          value={
            item.defaultValue === "" || item.defaultValue == null
              ? null
              : Number(item.defaultValue)
          }
          onChange={(next) =>
            onChange({ defaultValue: next == null ? "" : String(next) })
          }
        />
      );
    }
    if (choice && item.allowCustom === false) {
      return (
        <Select
          size="small"
          style={{ width: 160 }}
          allowClear
          showSearch
          placeholder={i18n.text("block.variable.config.defaultValue")}
          options={options
            .filter((option) => option.value)
            .map((option) => ({
              label: option.label || option.value,
              value: option.value,
            }))}
          value={item.defaultValue || undefined}
          onChange={(next) => onChange({ defaultValue: next || "" })}
        />
      );
    }
    return (
      <Input
        size="small"
        style={{ width: 160 }}
        allowClear
        placeholder={i18n.text("block.variable.config.defaultValue")}
        value={item.defaultValue || ""}
        onChange={(event) => onChange({ defaultValue: event.target.value })}
      />
    );
  };

  return (
    <div className={styles.row}>
      <Input
        size="small"
        className={styles.nameInput}
        value={item.name}
        status={invalid || duplicate ? "error" : undefined}
        placeholder={i18n.text("block.variable.config.name.placeholder")}
        onChange={(event) => onChange({ name: event.target.value.trim() })}
        onBlur={onBlurName}
      />
      <Input
        size="small"
        style={{ width: 140 }}
        allowClear
        value={item.label || ""}
        placeholder={i18n.text("block.variable.config.label.placeholder")}
        onChange={(event) => onChange({ label: event.target.value })}
      />
      <Select
        size="small"
        style={{ width: 110 }}
        value={control}
        options={CONTROLS.map((value) => ({
          value,
          label: i18n.text(`block.variable.config.control.${value}`),
        }))}
        onChange={(value) => onChange({ control: value })}
      />
      <Input
        size="small"
        style={{ width: 140 }}
        allowClear
        value={item.placeholder || ""}
        placeholder={i18n.text("block.variable.config.placeholder")}
        onChange={(event) => onChange({ placeholder: event.target.value })}
      />
      {renderDefault()}
      <Button size="small" type="link" danger onClick={onDelete}>
        {i18n.text("block.variable.config.delete")}
      </Button>
      {invalid || duplicate ? (
        <div className={styles.error}>
          {i18n.text(
            duplicate
              ? "block.variable.config.name.duplicate"
              : "block.variable.config.name.invalid",
          )}
        </div>
      ) : null}
      {choice ? (
        <div className={styles.extra}>
          <label className={styles.allowCustom}>
            {i18n.text("block.variable.config.allowCustom")}
            <Switch
              size="small"
              checked={item.allowCustom !== false}
              onChange={(checked) => onChange({ allowCustom: checked })}
            />
          </label>
          <Input.TextArea
            rows={3}
            style={{ width: 360 }}
            key={`${item.id}-${formatOptions(options)}`}
            defaultValue={formatOptions(options)}
            placeholder={i18n.text("block.variable.config.options.placeholder")}
            onBlur={(event) =>
              onChange({ options: parseOptions(event.target.value) })
            }
          />
        </div>
      ) : null}
    </div>
  );
};

export default VariableDataConfig;
