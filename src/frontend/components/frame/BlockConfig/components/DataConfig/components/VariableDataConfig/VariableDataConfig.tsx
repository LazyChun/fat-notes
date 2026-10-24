import React, { useState } from "react";
import { Button, Input, InputNumber, Segmented, Select, Switch } from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { useSafeState } from "ahooks";
import { useDbs, useDistinctValues, useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { resolveVariableDimensionQuery } from "@/utils/boardVariable";
import { basic } from "utils";
import { matchPinyin } from "@/utils/pinyinMatch";
import { DbIcon, HighLightText, Tip } from "components";
import OptionSelect from "@/components/blocks/Variable/OptionSelect";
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
    .map((option) => {
      const value = String(option.value || "").trim();
      const label = String(option.label || "").trim();
      if (!value && !label) {
        return "";
      }
      if (!value || !label || label === value) {
        return label || value;
      }
      return `${label}|${value}`;
    })
    .filter((line) => !!line)
    .join("\n");
};

const parseOptions = (text: string): BlockOptions.VariableOption[] => {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => !!line)
    .map((line) => {
      const sep = line.indexOf("|");
      if (sep < 0) {
        return { id: basic.uuid(), label: line, value: line };
      }
      const label = line.slice(0, sep).trim();
      const value = line.slice(sep + 1).trim() || label;
      return { id: basic.uuid(), label, value };
    });
};

const hasDistinctLabel = (options?: BlockOptions.VariableOption[]) => {
  return (options || []).some((option) => {
    const value = String(option.value || "").trim();
    const label = String(option.label || "").trim();
    return !!value && !!label && label !== value;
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
        showName: true,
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

type OptionsEditMode = "text" | "pair";

interface OptionsEditorProps {
  options: BlockOptions.VariableOption[];
  onChange: (options: BlockOptions.VariableOption[]) => void;
}

const OptionsEditor = (props: OptionsEditorProps) => {
  const { options, onChange } = props;
  const i18n = useI18n();
  const [mode, setMode] = useState<OptionsEditMode>(
    hasDistinctLabel(options) ? "pair" : "text",
  );
  const [text, setText] = useState(() => formatOptions(options));

  const commitText = () => {
    const parsed = parseOptions(text);
    const formatted = formatOptions(parsed);
    setText(formatted);
    if (formatted !== formatOptions(options)) {
      onChange(parsed);
    }
  };

  const switchMode = (next: OptionsEditMode) => {
    if (next === mode) {
      return;
    }
    if (mode === "text") {
      commitText();
    } else {
      setText(formatOptions(options));
    }
    setMode(next);
  };

  const updateOption = (
    index: number,
    patch: Partial<BlockOptions.VariableOption>,
  ) => {
    onChange(
      options.map((option, optionIndex) =>
        optionIndex === index ? { ...option, ...patch } : option,
      ),
    );
  };

  return (
    <div className={styles.optionsEditor}>
      <Segmented
        size="small"
        value={mode}
        options={[
          {
            label: i18n.text("block.variable.config.options.mode.text"),
            value: "text",
          },
          {
            label: i18n.text("block.variable.config.options.mode.pair"),
            value: "pair",
          },
        ]}
        onChange={(next) => switchMode(next as OptionsEditMode)}
      />
      {mode === "text" ? (
        <Input.TextArea
          rows={3}
          className={styles.optionsText}
          spellCheck={false}
          value={text}
          placeholder={i18n.text("block.variable.config.options.placeholder")}
          onChange={(event) => setText(event.target.value)}
          onBlur={commitText}
        />
      ) : (
        <div className={styles.optionPairs}>
          <div className={styles.optionPairHead}>
            <span className={styles.pairValue}>
              {i18n.text("block.variable.config.options.value")}
            </span>
            <span className={styles.pairLabel}>
              {i18n.text("block.variable.config.options.label")}
            </span>
          </div>
          {options.map((option, index) => (
            <div
              key={option.id || `option-${index}`}
              className={styles.optionPair}
            >
              <Input
                size="small"
                className={styles.pairValue}
                spellCheck={false}
                value={option.value || ""}
                placeholder={i18n.text(
                  "block.variable.config.options.value.placeholder",
                )}
                onChange={(event) =>
                  updateOption(index, { value: event.target.value })
                }
              />
              <Input
                size="small"
                className={styles.pairLabel}
                spellCheck={false}
                value={option.label || ""}
                placeholder={i18n.text(
                  "block.variable.config.options.label.placeholder",
                )}
                onChange={(event) =>
                  updateOption(index, { label: event.target.value })
                }
              />
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={() =>
                  onChange(
                    options.filter((_, optionIndex) => optionIndex !== index),
                  )
                }
              />
            </div>
          ))}
          <Button
            type="dashed"
            size="small"
            icon={<PlusOutlined />}
            onClick={() =>
              onChange(
                options.concat({
                  id: basic.uuid(),
                  label: "",
                  value: "",
                }),
              )
            }
          >
            {i18n.text("block.variable.config.options.add")}
          </Button>
        </div>
      )}
    </div>
  );
};

const dimensionColumns = (table?: Db.DbsTable) => {
  return (table?.columns || []).filter((col) => col.colType !== "metric");
};

const DimensionPickers = (props: {
  item: BlockOptions.VariableItem;
  onChange: (patch: Partial<BlockOptions.VariableItem>) => void;
}) => {
  const { item, onChange } = props;
  const i18n = useI18n();
  const { dsItems, getDbItemByDsItemId } = useDbs();
  const [sourceSearch, setSourceSearch] = useSafeState("");
  const [tableSearch, setTableSearch] = useSafeState("");
  const dsItem = dsItems?.find((source) => source.id === item.dsSourceId);
  const tables = dsItem?.tables || [];
  const dsTable = tables.find((table) => table.id === item.dsTableId);
  const columns = dimensionColumns(dsTable);
  const showSources = (dsItems || []).filter((source) =>
    matchPinyin(source?.name || "", sourceSearch.trim()),
  );
  const showTables = tables.filter((table) =>
    matchPinyin(table?.name || "", tableSearch.trim()),
  );

  const handleSource = (sourceId: string) => {
    const source = dsItems?.find((current) => current.id === sourceId);
    const nextTables = source?.tables || [];
    const table = nextTables.length === 1 ? nextTables[0] : undefined;
    const nextColumns = dimensionColumns(table);
    onChange({
      dsSourceId: sourceId,
      dsTableId: table?.id || "",
      dsColumnId: nextColumns.length === 1 ? nextColumns[0].id : "",
    });
    setSourceSearch("");
    setTableSearch("");
  };

  const handleTable = (tableId: string) => {
    const table = tables.find((current) => current.id === tableId);
    const nextColumns = dimensionColumns(table);
    onChange({
      dsTableId: tableId,
      dsColumnId: nextColumns.length === 1 ? nextColumns[0].id : "",
    });
    setTableSearch("");
  };

  return (
    <div className={styles.dimensionPickers}>
      <Select
        size="small"
        style={{ width: 200 }}
        showSearch
        filterOption={false}
        searchValue={sourceSearch}
        onSearch={setSourceSearch}
        placeholder={i18n.text("block.query.ds.placeholder")}
        value={dsItem ? item.dsSourceId : undefined}
        onChange={handleSource}
      >
        {showSources.map((source) => {
          const sourceDb = getDbItemByDsItemId(source.id);
          return (
            <Select.Option key={source.id} value={source.id}>
              <span className={styles.selectItem}>
                <DbIcon dbType={sourceDb?.dbType} size={16} />
                <Tip text={source.name}>
                  <HighLightText searchText={sourceSearch}>
                    {source.name}
                  </HighLightText>
                </Tip>
              </span>
            </Select.Option>
          );
        })}
      </Select>
      <Select
        size="small"
        style={{ width: 200 }}
        showSearch
        filterOption={false}
        disabled={!dsItem}
        searchValue={tableSearch}
        onSearch={setTableSearch}
        placeholder={i18n.text("block.query.table.dsTable.placeholder")}
        value={dsTable ? item.dsTableId : undefined}
        onChange={handleTable}
      >
        {showTables.map((table) => (
          <Select.Option key={table.id} value={table.id}>
            <Tip text={table.name}>
              <HighLightText searchText={tableSearch}>{table.name}</HighLightText>
            </Tip>
          </Select.Option>
        ))}
      </Select>
      <Select
        size="small"
        style={{ width: 160 }}
        showSearch
        allowClear
        disabled={!dsTable}
        placeholder={i18n.text(
          "block.variable.config.options.dimension.placeholder",
        )}
        value={
          columns.some((col) => col.id === item.dsColumnId)
            ? item.dsColumnId
            : undefined
        }
        options={columns.map((col) => ({ value: col.id, label: col.name }))}
        filterOption={(input, option) =>
          matchPinyin(String(option?.label ?? ""), String(input || ""))
        }
        onChange={(value) => onChange({ dsColumnId: value || "" })}
      />
      {dsTable && columns.length === 0 ? (
        <span className={styles.empty}>
          {i18n.text("block.variable.config.options.dimension.empty")}
        </span>
      ) : null}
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
  const dsItems = useAppSelector((state) => state.ds.sources);
  const dbItems = useAppSelector((state) => state.db.items);
  const control = item.control || "text";
  const choice = control === "select" || control === "multiSelect";
  const dimension = choice && item.optionSource === "dimension";
  const { values: dimensionValues, loading } = useDistinctValues(
    dimension
      ? resolveVariableDimensionQuery(item, dsItems, dbItems)
      : undefined,
  );
  const options = item.options || [];
  const choiceOptions = dimension
    ? dimensionValues
        .map((value) => String(value ?? "").trim())
        .filter((value) => value !== "")
        .map((value) => ({ label: value, value }))
    : options;

  const renderDefault = () => {
    if (control === "multiSelect" || control === "select") {
      return (
        <OptionSelect
          multiple={control === "multiSelect"}
          allowCustom={item.allowCustom !== false}
          loading={dimension && loading}
          style={{ width: control === "multiSelect" ? 220 : 160 }}
          placeholder={i18n.text("block.variable.config.defaultValue")}
          options={choiceOptions}
          separator=","
          value={item.defaultValue || ""}
          onChange={(next) => onChange({ defaultValue: next })}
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
      <div className={styles.extra}>
        <label className={styles.showName}>
          {i18n.text("block.variable.config.showName")}
          <Switch
            size="small"
            checked={item.showName !== false}
            onChange={(checked) => onChange({ showName: checked })}
          />
        </label>
        {choice ? (
          <>
            <label className={styles.allowCustom}>
              {i18n.text("block.variable.config.allowCustom")}
              <Switch
                size="small"
                checked={item.allowCustom !== false}
                onChange={(checked) => onChange({ allowCustom: checked })}
              />
            </label>
            {control === "select" ? (
              <>
                <label className={styles.showName}>
                  {i18n.text("block.variable.config.carousel")}
                  <Switch
                    size="small"
                    checked={item.carousel === true}
                    onChange={(checked) =>
                      onChange({
                        carousel: checked,
                        carouselInterval:
                          item.carouselInterval && item.carouselInterval >= 1
                            ? item.carouselInterval
                            : 5,
                      })
                    }
                  />
                </label>
                {item.carousel ? (
                  <label className={styles.carouselInterval}>
                    {i18n.text("block.variable.config.carouselInterval")}
                    <InputNumber
                      size="small"
                      min={1}
                      precision={0}
                      style={{ width: 72 }}
                      value={item.carouselInterval || 5}
                      onChange={(next) =>
                        onChange({
                          carouselInterval:
                            next != null && next >= 1 ? Math.round(next) : 5,
                        })
                      }
                    />
                    <span>
                      {i18n.text(
                        "block.variable.config.carouselInterval.unit",
                      )}
                    </span>
                  </label>
                ) : null}
              </>
            ) : null}
            <div className={styles.optionSource}>
              {i18n.text("block.variable.config.options.source")}
              <Segmented
                size="small"
                value={dimension ? "dimension" : "custom"}
                options={[
                  {
                    label: i18n.text(
                      "block.variable.config.options.source.custom",
                    ),
                    value: "custom",
                  },
                  {
                    label: i18n.text(
                      "block.variable.config.options.source.dimension",
                    ),
                    value: "dimension",
                  },
                ]}
                onChange={(next) =>
                  onChange({
                    optionSource: next as BlockOptions.VariableOptionSource,
                  })
                }
              />
            </div>
            {dimension ? (
              <DimensionPickers item={item} onChange={onChange} />
            ) : (
              <OptionsEditor
                options={options}
                onChange={(next) => onChange({ options: next })}
              />
            )}
          </>
        ) : null}
      </div>
    </div>
  );
};

export default VariableDataConfig;
