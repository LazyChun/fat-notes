import React, { useMemo } from "react";
import { Button, Checkbox, Input, InputNumber, Select, Switch } from "antd";
import { useSafeState } from "ahooks";
import { useDbs, useDistinctValues, useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { basic, filter as filterUtil } from "utils";
import { matchPinyin } from "@/utils/pinyinMatch";
import { DbIcon, HighLightText, Tip } from "components";
import styles from "./FilterDataConfig.less";

const COLUMN_CONTROLS: BlockOptions.FilterControl[] = ["select", "multiSelect"];

const CUSTOM_CONTROLS: BlockOptions.FilterControl[] = [
  "select",
  "multiSelect",
  "text",
  "number",
];

const kindByCol = (col: Db.DbsColumn): BlockOptions.FilterFieldKind => {
  return col.colType === "metric" ? "metric" : "dimension";
};

const formatOptions = (options?: BlockOptions.FilterFieldOption[]) => {
  return (options || [])
    .map((option) =>
      !option.value || option.label === option.value
        ? option.label
        : `${option.label}|${option.value}`,
    )
    .join("\n");
};

const readMulti = (value?: string) => {
  const raw = String(value || "");
  if (!raw) {
    return [];
  }
  if (raw.includes(filterUtil.valuesSplit())) {
    return raw
      .split(filterUtil.valuesSplit())
      .map((part) => part.trim())
      .filter((part) => part !== "");
  }
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "");
};

const columnControl = (
  control?: BlockOptions.FilterControl,
): BlockOptions.FilterControl => {
  return control === "multiSelect" ? "multiSelect" : "select";
};

const parseOptions = (text: string): BlockOptions.FilterFieldOption[] => {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => !!line)
    .map((line) => {
      const [labelRaw, valueRaw] = line.split("|");
      const label = (labelRaw || "").trim();
      const value = (valueRaw || label).trim();
      return { label, value };
    });
};

const OperatorSelect = (props: {
  field: BlockOptions.FilterField;
  onChange: (operators: Filter.OperatorType[]) => void;
}) => {
  const { field, onChange } = props;
  const i18n = useI18n();
  const allTypes = filterUtil
    .getOperatorTypes()
    .map((item) => item.type) as Filter.OperatorType[];
  const selected = (
    field.operators?.length ? field.operators : [field.operator || "equal"]
  ).filter((item) => allTypes.includes(item));
  const allSelected = allTypes.every((item) => selected.includes(item));

  const apply = (next: Filter.OperatorType[]) => {
    onChange(next.length ? next : ["equal"]);
  };

  return (
    <Select
      size="small"
      mode="multiple"
      maxTagCount="responsive"
      style={{ width: 200 }}
      value={selected}
      options={allTypes.map((type) => {
        const sign = filterUtil.getSignByType(type);
        return {
          value: type,
          label: `${sign} ${i18n.text("filter.operator." + type)}`,
        };
      })}
      popupRender={(menu) => (
        <>
          <div
            className={styles.operatorAll}
            onMouseDown={(event) => event.preventDefault()}
          >
            <Checkbox
              checked={allSelected}
              indeterminate={selected.length > 0 && !allSelected}
              onChange={(event) => apply(event.target.checked ? allTypes : ["equal"])}
            >
              {i18n.text("block.filter.config.operator.all")}
            </Checkbox>
          </div>
          {menu}
        </>
      )}
      onChange={(values: Filter.OperatorType[]) => apply(values)}
    />
  );
};

const ValueSelect = (props: {
  multiple?: boolean;
  value?: string;
  options: string[];
  loading?: boolean;
  placeholder: string;
  onChange: (value: string) => void;
}) => {
  const { multiple, value, options, loading, placeholder, onChange } = props;
  const selected = multiple ? readMulti(value) : [];
  const choices = Array.from(
    new Set(options.concat(multiple ? selected : value ? [value] : [])),
  ).filter((item) => item !== "");
  return (
    <Select
      size="small"
      allowClear
      showSearch
      loading={loading}
      mode={multiple ? "multiple" : undefined}
      maxTagCount={multiple ? "responsive" : undefined}
      style={{ width: 180 }}
      placeholder={placeholder}
      popupMatchSelectWidth={false}
      value={multiple ? selected : value || undefined}
      options={choices.map((item) => ({ value: item, label: item }))}
      onChange={(next) => {
        const picked = next as string | string[] | null | undefined;
        if (multiple) {
          const list = Array.isArray(picked) ? picked : [];
          onChange(list.join(filterUtil.valuesSplit()));
          return;
        }
        onChange(typeof picked === "string" ? picked : "");
      }}
    />
  );
};

const controlOptions = (
  controls: BlockOptions.FilterControl[],
  labelOf: (control: BlockOptions.FilterControl) => string,
) => {
  return controls.map((item) => ({ value: item, label: labelOf(item) }));
};

const ColumnRow = (props: {
  col: Db.DbsColumn;
  field?: BlockOptions.FilterField;
  dbId?: string;
  dbTableId?: string;
  column?: string;
  onToggle: (checked: boolean) => void;
  onPatch: (patch: Partial<BlockOptions.FilterField>) => void;
}) => {
  const { col, field, dbId, dbTableId, column, onToggle, onPatch } = props;
  const i18n = useI18n();
  const { values, loading } = useDistinctValues(
    field && dbId && dbTableId && column
      ? { dbId, dbTableId, column }
      : undefined,
  );
  const control = columnControl(field?.control);
  return (
    <div className={styles.row}>
      <Checkbox checked={!!field} onChange={(e) => onToggle(e.target.checked)}>
        <span className={styles.name}>{col.name}</span>
      </Checkbox>
      {field ? (
        <>
          <OperatorSelect
            field={field}
            onChange={(next) => {
              const current = field.operator || "equal";
              onPatch({
                operators: next,
                operator: next.includes(current) ? current : next[0],
              });
            }}
          />
          <Select
            size="small"
            style={{ width: 110 }}
            value={control}
            options={controlOptions(COLUMN_CONTROLS, (item) =>
              i18n.text("block.filter.control." + item),
            )}
            onChange={(value: BlockOptions.FilterControl) =>
              onPatch({
                control: value,
                defaultValue:
                  value === "multiSelect"
                    ? field.defaultValue
                    : readMulti(field.defaultValue)[0] || "",
              })
            }
          />
          <ValueSelect
            multiple={control === "multiSelect"}
            value={field.defaultValue}
            options={values}
            loading={loading}
            placeholder={i18n.text("block.filter.config.defaultValue")}
            onChange={(defaultValue) => onPatch({ defaultValue })}
          />
          <Input
            size="small"
            style={{ width: 140 }}
            allowClear
            value={field.alias || ""}
            placeholder={i18n.text("block.filter.config.alias")}
            onChange={(e) => onPatch({ alias: e.target.value })}
          />
        </>
      ) : null}
    </div>
  );
};

const CustomRow = (props: {
  field: BlockOptions.FilterField;
  onPatch: (patch: Partial<BlockOptions.FilterField>) => void;
  onDelete: () => void;
}) => {
  const { field, onPatch, onDelete } = props;
  const i18n = useI18n();
  const control = field.control || "text";
  const choice = control === "select" || control === "multiSelect";
  const optionValues = (field.options || []).map((option) => option.value);
  return (
    <div className={styles.row}>
      <Input
        size="small"
        className={styles.keyInput}
        allowClear
        value={field.key || ""}
        placeholder={i18n.text("block.filter.config.custom.key")}
        onChange={(e) => onPatch({ key: e.target.value })}
      />
      <Input
        size="small"
        style={{ width: 140 }}
        allowClear
        value={field.name || ""}
        placeholder={i18n.text("block.filter.config.custom.title")}
        onChange={(e) => onPatch({ name: e.target.value })}
      />
      <OperatorSelect
        field={field}
        onChange={(next) => {
          const current = field.operator || "equal";
          onPatch({
            operators: next,
            operator: next.includes(current) ? current : next[0],
          });
        }}
      />
      <Select
        size="small"
        style={{ width: 110 }}
        value={control}
        options={controlOptions(CUSTOM_CONTROLS, (item) =>
          i18n.text("block.filter.control." + item),
        )}
        onChange={(value: BlockOptions.FilterControl) =>
          onPatch({
            control: value,
            defaultValue:
              value === "multiSelect"
                ? field.defaultValue
                : readMulti(field.defaultValue)[0] || field.defaultValue || "",
          })
        }
      />
      {choice ? (
        <ValueSelect
          multiple={control === "multiSelect"}
          value={field.defaultValue}
          options={optionValues}
          placeholder={i18n.text("block.filter.config.defaultValue")}
          onChange={(defaultValue) => onPatch({ defaultValue })}
        />
      ) : control === "number" ? (
        <InputNumber
          size="small"
          style={{ width: 160 }}
          placeholder={i18n.text("block.filter.config.defaultValue")}
          value={
            field.defaultValue === "" ||
            field.defaultValue == null ||
            Number.isNaN(Number(field.defaultValue))
              ? null
              : Number(field.defaultValue)
          }
          onChange={(next) =>
            onPatch({ defaultValue: next == null ? "" : String(next) })
          }
        />
      ) : (
        <Input
          size="small"
          style={{ width: 160 }}
          allowClear
          value={field.defaultValue || ""}
          placeholder={i18n.text("block.filter.config.defaultValue")}
          onChange={(e) => onPatch({ defaultValue: e.target.value })}
        />
      )}
      <Button size="small" type="link" danger onClick={onDelete}>
        {i18n.text("block.filter.config.delete")}
      </Button>
      {choice ? (
        <div className={styles.extra}>
          <Input.TextArea
            rows={3}
            style={{ width: 360 }}
            defaultValue={formatOptions(field.options)}
            key={`${field.id}-${formatOptions(field.options)}`}
            placeholder={i18n.text("block.filter.config.custom.values")}
            onBlur={(e) => onPatch({ options: parseOptions(e.target.value) })}
          />
        </div>
      ) : null}
    </div>
  );
};

const FilterDataConfig = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { dsItems, getDbItemByDsItemId } = useDbs();
  const dbItems = useAppSelector((state) => state.db.items);
  const currentBlock = useAppSelector((state) => state.blockEdit.currentBlock);
  const filterConf = currentBlock?.options?.filter;
  const fields = filterConf?.fields || [];
  const [sourceSearch, setSourceSearch] = useSafeState("");
  const [tableSearch, setTableSearch] = useSafeState("");

  const updateFilter = (next: Partial<BlockOptions.FilterCard>) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.filter",
        value: {
          applyMode: "instant",
          fields: [],
          ...filterConf,
          ...next,
        },
      }),
    );
  };

  const dsItem = dsItems?.find((item) => item.id === filterConf?.dsSourceId);
  const tables = dsItem?.tables || [];
  const dsTable = tables.find((table) => table.id === filterConf?.dsTableId);
  const dbItem =
    dbItems?.find((item) => item.id === dsItem?.dbId) ||
    (filterConf?.dsSourceId
      ? getDbItemByDsItemId(filterConf.dsSourceId)
      : undefined);
  const dbTable = dbItem?.tables?.find((table) => table.id === dsTable?.dbTableId);

  const showSources = useMemo(() => {
    return (dsItems || []).filter((item) =>
      matchPinyin(item?.name || "", sourceSearch.trim()),
    );
  }, [dsItems, sourceSearch]);

  const showTables = useMemo(() => {
    return tables.filter((table) =>
      matchPinyin(table?.name || "", tableSearch.trim()),
    );
  }, [tables, tableSearch]);

  const columns = dsTable?.columns || [];
  const dimensionCols = columns.filter((col) => col.colType !== "metric");
  const metricCols = columns.filter((col) => col.colType === "metric");

  const customFields = fields.filter((field) => field.custom);

  const handleSource = (sourceId: string) => {
    const source = dsItems?.find((item) => item.id === sourceId);
    const nextTables = source?.tables || [];
    updateFilter({
      dsSourceId: sourceId,
      dsTableId: nextTables.length === 1 ? nextTables[0].id : "",
      fields: fields.filter((field) => field.custom),
    });
  };

  const handleTable = (tableId: string) => {
    updateFilter({
      dsTableId: tableId,
      fields: fields.filter((field) => field.custom),
    });
  };

  const fieldOf = (col: Db.DbsColumn) => {
    return fields.find(
      (field) => field.dsColumnId === col.id || field.id === col.id,
    );
  };

  const toggleCol = (col: Db.DbsColumn, checked: boolean) => {
    if (!checked) {
      updateFilter({
        fields: fields.filter(
          (field) => field.dsColumnId !== col.id && field.id !== col.id,
        ),
      });
      return;
    }
    if (fieldOf(col)) {
      return;
    }
    updateFilter({
      fields: fields.concat({
        id: col.id,
        dsColumnId: col.id,
        kind: kindByCol(col),
        name: col.name,
        operator: "equal",
        control: "select",
        placeholder: "",
        defaultValue: "",
        options: [],
      }),
    });
  };

  const patchField = (
    col: Db.DbsColumn,
    patch: Partial<BlockOptions.FilterField>,
  ) => {
    updateFilter({
      fields: fields.map((field) =>
        field.dsColumnId === col.id || field.id === col.id
          ? { ...field, ...patch, name: col.name }
          : field,
      ),
    });
  };

  const patchCustom = (
    id: string,
    patch: Partial<BlockOptions.FilterField>,
  ) => {
    updateFilter({
      fields: fields.map((field) =>
        field.id === id ? { ...field, ...patch } : field,
      ),
    });
  };

  const addCustom = () => {
    updateFilter({
      fields: fields.concat({
        id: basic.uuid(),
        custom: true,
        key: "",
        kind: "custom",
        name: "",
        operator: "equal",
        control: "text",
        placeholder: "",
        defaultValue: "",
        options: [],
      }),
    });
  };

  const columnNameOf = (col: Db.DbsColumn) => {
    return (
      dbTable?.columns?.find((item) => item.id === col.dbColumnId)?.name || ""
    );
  };

  return (
    <div className={styles.container}>
      <p className={styles.hint}>{i18n.text("block.filter.config.hint")}</p>
      <div className={styles.toolbar}>
        <div className={styles.field}>
          <span className={styles.label}>
            {i18n.text("block.filter.config.source")}
          </span>
          <Select
            style={{ width: 220 }}
            showSearch
            filterOption={false}
            searchValue={sourceSearch}
            onSearch={setSourceSearch}
            placeholder={i18n.text("block.query.ds.placeholder")}
            value={filterConf?.dsSourceId || undefined}
            onChange={handleSource}
          >
            {showSources.map((item) => {
              const sourceDb = getDbItemByDsItemId(item.id);
              return (
                <Select.Option key={item.id} value={item.id}>
                  <span className={styles.selectItem}>
                    <DbIcon dbType={sourceDb?.dbType} size={16} />
                    <Tip text={item.name}>
                      <HighLightText searchText={sourceSearch}>
                        {item.name}
                      </HighLightText>
                    </Tip>
                  </span>
                </Select.Option>
              );
            })}
          </Select>
        </div>
        <div className={styles.field}>
          <span className={styles.label}>
            {i18n.text("block.query.table.dsTable")}
          </span>
          <Select
            style={{ width: 220 }}
            showSearch
            filterOption={false}
            disabled={!dsItem}
            searchValue={tableSearch}
            onSearch={setTableSearch}
            placeholder={i18n.text("block.query.table.dsTable.placeholder")}
            value={filterConf?.dsTableId || undefined}
            onChange={handleTable}
          >
            {showTables.map((table) => (
              <Select.Option key={table.id} value={table.id}>
                <Tip text={table.name}>
                  <HighLightText searchText={tableSearch}>
                    {table.name}
                  </HighLightText>
                </Tip>
              </Select.Option>
            ))}
          </Select>
        </div>
        <div className={styles.field}>
          <span className={styles.label}>
            {i18n.text("block.filter.config.applyMode")}
          </span>
          <Select
            style={{ width: 180 }}
            value={filterConf?.applyMode || "instant"}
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
            onChange={(value) => updateFilter({ applyMode: value })}
          />
        </div>
      </div>
      {!dsItem ? (
        <div className={styles.empty}>
          {i18n.text("block.filter.config.noSource")}
        </div>
      ) : !dsTable ? (
        <div className={styles.empty}>
          {i18n.text("block.filter.config.noTable")}
        </div>
      ) : columns.length === 0 ? (
        <div className={styles.empty}>
          {i18n.text("block.filter.config.noColumns")}
        </div>
      ) : (
        <>
          <div className={styles.group}>
            <div className={styles.groupTitle}>
              <span>{i18n.text("block.filter.kind.dimension")}</span>
              <label className={styles.showLabel}>
                {i18n.text("block.filter.config.showKind")}
                <Switch
                  size="small"
                  checked={filterConf?.showDimensionLabel !== false}
                  onChange={(checked) =>
                    updateFilter({ showDimensionLabel: checked })
                  }
                />
              </label>
            </div>
            {dimensionCols.length === 0 ? (
              <div className={styles.empty}>
                {i18n.text("block.filter.config.none")}
              </div>
            ) : (
              dimensionCols.map((col) => (
                <ColumnRow
                  key={col.id}
                  col={col}
                  field={fieldOf(col)}
                  dbId={dbItem?.id}
                  dbTableId={dbTable?.id}
                  column={columnNameOf(col)}
                  onToggle={(checked) => toggleCol(col, checked)}
                  onPatch={(patch) => patchField(col, patch)}
                />
              ))
            )}
          </div>
          <div className={styles.group}>
            <div className={styles.groupTitle}>
              <span>{i18n.text("block.filter.kind.metric")}</span>
              <label className={styles.showLabel}>
                {i18n.text("block.filter.config.showKind")}
                <Switch
                  size="small"
                  checked={filterConf?.showMetricLabel !== false}
                  onChange={(checked) =>
                    updateFilter({ showMetricLabel: checked })
                  }
                />
              </label>
            </div>
            {metricCols.length === 0 ? (
              <div className={styles.empty}>
                {i18n.text("block.filter.config.none")}
              </div>
            ) : (
              metricCols.map((col) => (
                <ColumnRow
                  key={col.id}
                  col={col}
                  field={fieldOf(col)}
                  dbId={dbItem?.id}
                  dbTableId={dbTable?.id}
                  column={columnNameOf(col)}
                  onToggle={(checked) => toggleCol(col, checked)}
                  onPatch={(patch) => patchField(col, patch)}
                />
              ))
            )}
          </div>
        </>
      )}
      <div className={styles.group}>
        <div className={styles.groupTitle}>
          <span>{i18n.text("block.filter.config.custom")}</span>
          <label className={styles.showLabel}>
            {i18n.text("block.filter.config.showKind")}
            <Switch
              size="small"
              checked={filterConf?.showCustomLabel !== false}
              onChange={(checked) => updateFilter({ showCustomLabel: checked })}
            />
          </label>
          <Button size="small" onClick={addCustom}>
            {i18n.text("block.filter.config.custom.add")}
          </Button>
        </div>
        {customFields.length === 0 ? (
          <div className={styles.empty}>
            {i18n.text("block.filter.config.custom.empty")}
          </div>
        ) : (
          customFields.map((field) => (
            <CustomRow
              key={field.id}
              field={field}
              onPatch={(patch) => patchCustom(field.id, patch)}
              onDelete={() =>
                updateFilter({
                  fields: fields.filter((item) => item.id !== field.id),
                })
              }
            />
          ))
        )}
      </div>
    </div>
  );
};

export default FilterDataConfig;
