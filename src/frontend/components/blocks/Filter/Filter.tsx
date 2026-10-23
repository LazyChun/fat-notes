import React, { useEffect, useMemo, useRef } from "react";
import classNames from "classnames";
import { Button, Input, InputNumber, Select } from "antd";
import { CloseCircleFilled } from "@ant-design/icons";
import styles from "./Filter.less";
import { useSafeState } from "ahooks";
import dayjs from "dayjs";
import { BlockFrame } from "../";
import { useDbs, useDistinctValues, useI18n, useTriggerBlockActions } from "hooks";
import { useAppSelector } from "reducers/store";
import { filter as filterUtil, time } from "utils";

interface FilterProps {
  item: Block.Item;
  inConfig?: boolean;
}

const splitValues = (value?: string) => {
  return String(value || "")
    .split(filterUtil.valuesSplit())
    .map((part) => part.trim())
    .filter((part) => part !== "");
};

const joinValues = (values: string[]) => {
  return values.filter((part) => part !== "").join(filterUtil.valuesSplit());
};

const joinRange = (min: string, max: string) => {
  if (!String(min || "").trim() && !String(max || "").trim()) {
    return "";
  }
  return `${min || ""}${filterUtil.valuesSplit()}${max || ""}`;
};

const operatorsOf = (
  field: BlockOptions.FilterField,
): Filter.OperatorType[] => {
  const list = (field.operators || []).filter((item) => !!item);
  if (list.length) {
    return list;
  }
  return [field.operator || "equal"];
};

const defaultOperator = (
  field: BlockOptions.FilterField,
): Filter.OperatorType => {
  const list = operatorsOf(field);
  if (field.operator && list.includes(field.operator)) {
    return field.operator;
  }
  return list[0] || "equal";
};

const initialValue = (field: BlockOptions.FilterField) => {
  const raw = String(field.defaultValue || "").trim();
  const operator = defaultOperator(field);
  if (!raw || raw.includes(filterUtil.valuesSplit())) {
    return raw;
  }
  if (field.control === "multiSelect" || operator === "between") {
    const parts = raw.split(",").map((part) => part.trim());
    if (operator === "between") {
      return joinRange(parts[0] || "", parts[1] || "");
    }
    return joinValues(parts);
  }
  return raw;
};

const Filter = (props: FilterProps) => {
  const { item, inConfig } = props;
  const i18n = useI18n();
  const { dsItems } = useDbs();
  const dbItems = useAppSelector((state) => state.db.items);
  const filterConf = item.options?.filter;
  const fields = filterConf?.fields || [];
  const applyMode = filterConf?.applyMode || "instant";
  const [values, setValues] = useSafeState<Record<string, string>>({});
  const [activeOps, setActiveOps] = useSafeState<Record<string, string>>({});
  const valuesRef = useRef<Record<string, string>>({});
  const activeOpsRef = useRef<Record<string, string>>({});
  const publishTimerRef = useRef<number | undefined>(undefined);

  const fieldKey = useMemo(() => {
    return fields
      .map(
        (field) =>
          `${field.id}:${field.defaultValue || ""}:${field.control || ""}:${field.operator || ""}`,
      )
      .join("|");
  }, [fields]);
  const appliedRef = useRef<Record<string, string>>({});

  useEffect(() => {
    const next: Record<string, string> = {};
    const nextOps = { ...activeOpsRef.current };
    let opsChanged = false;
    const alive: Record<string, string> = {};
    fields.forEach((field) => {
      const signature = `${field.defaultValue || ""}\n${field.control || ""}\n${field.operator || ""}`;
      const previous = appliedRef.current[field.id];
      const current = valuesRef.current[field.id];
      if (previous === undefined || previous !== signature || current === undefined) {
        next[field.id] = initialValue(field);
        if (previous !== undefined && previous !== signature) {
          const previousOperator = previous.split("\n")[2] || "";
          if (previousOperator !== (field.operator || "")) {
            delete nextOps[field.id];
            opsChanged = true;
          }
        }
      } else {
        next[field.id] = current;
      }
      alive[field.id] = signature;
    });
    Object.keys(nextOps).forEach((id) => {
      if (!alive[id]) {
        delete nextOps[id];
        opsChanged = true;
      }
    });
    appliedRef.current = alive;
    valuesRef.current = next;
    setValues(next);
    if (opsChanged) {
      activeOpsRef.current = nextOps;
      setActiveOps(nextOps);
    }
  }, [fieldKey]);

  const { handleTrigger } = useTriggerBlockActions({
    blockItem: item,
    inConfig,
  });

  const operatorOf = (field: BlockOptions.FilterField) => {
    const list = operatorsOf(field);
    const current = activeOpsRef.current[field.id] || activeOps[field.id];
    if (current && list.includes(current as Filter.OperatorType)) {
      return current;
    }
    return defaultOperator(field);
  };

  const toDimValues = (next: Record<string, string>) => {
    const dims: Record<string, string> = {
      triggerDate: dayjs().format(time.TIME_FORMAT),
    };
    fields.forEach((field) => {
      dims[field.id] = next[field.id] || "";
      dims[`__operator__${field.id}`] = operatorOf(field);
    });
    return dims;
  };

  const publish = (next: Record<string, string>) => {
    window.clearTimeout(publishTimerRef.current);
    handleTrigger("onChange", undefined, toDimValues(next));
  };

  const commit = (fieldId: string, value: string) => {
    const next = { ...valuesRef.current, [fieldId]: value };
    valuesRef.current = next;
    setValues(next);
    if (applyMode !== "instant") {
      return;
    }
    window.clearTimeout(publishTimerRef.current);
    publishTimerRef.current = window.setTimeout(() => publish(next), 300);
  };

  const changeOperator = (fieldId: string, nextOp: string) => {
    const field = fields.find((item) => item.id === fieldId);
    if (!field) {
      return;
    }
    const prev = operatorOf(field);
    let value = valuesRef.current[fieldId] || "";
    if (prev === "between" && nextOp !== "between") {
      value = filterUtil.getRangeNumbers(value)[0] || "";
    } else if (
      prev !== "between" &&
      nextOp === "between" &&
      value &&
      !value.includes(filterUtil.valuesSplit())
    ) {
      value = joinRange(value, "");
    }
    const nextOps = { ...activeOpsRef.current, [fieldId]: nextOp };
    activeOpsRef.current = nextOps;
    setActiveOps(nextOps);
    const nextValues = { ...valuesRef.current, [fieldId]: value };
    valuesRef.current = nextValues;
    setValues(nextValues);
    if (applyMode === "instant") {
      publish(nextValues);
    }
  };

  const handleClear = () => {
    const next: Record<string, string> = {};
    fields.forEach((field) => {
      next[field.id] = "";
    });
    valuesRef.current = next;
    setValues(next);
    publish(next);
  };

  useEffect(() => {
    return () => window.clearTimeout(publishTimerRef.current);
  }, []);

  const columnOf = (field: BlockOptions.FilterField) => {
    if (field.custom || field.kind === "custom") {
      return undefined;
    }
    const dsItem = dsItems?.find((source) => source.id === filterConf?.dsSourceId);
    const dsTable = dsItem?.tables?.find((table) => table.id === filterConf?.dsTableId);
    const dsCol = dsTable?.columns?.find(
      (col) => col.id === field.dsColumnId || col.id === field.id,
    );
    const dbItem = dbItems?.find((db) => db.id === dsItem?.dbId);
    const dbTable = dbItem?.tables?.find((table) => table.id === dsTable?.dbTableId);
    const column = dbTable?.columns?.find((col) => col.id === dsCol?.dbColumnId);
    if (!dbItem?.id || !dbTable?.id || !column?.name) {
      return undefined;
    }
    return { dbId: dbItem.id, dbTableId: dbTable.id, column: column.name };
  };

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        {fields.length === 0 ? (
          <div className={styles.empty}>{i18n.text("block.filter.empty")}</div>
        ) : (
          <div className={styles.bar}>
            {fields.map((field) => (
              <FilterFieldItem
                key={field.id}
                field={field}
                column={columnOf(field)}
                operator={operatorOf(field)}
                operators={operatorsOf(field)}
                showKindLabel={
                  field.kind === "custom"
                    ? filterConf?.showCustomLabel !== false
                    : field.kind === "metric"
                      ? filterConf?.showMetricLabel !== false
                      : filterConf?.showDimensionLabel !== false
                }
                value={values[field.id] || ""}
                onCommit={commit}
                onOperatorChange={changeOperator}
              />
            ))}
            {applyMode === "manual" || filterConf?.showClear !== false ? (
              <div className={styles.actions}>
                {applyMode === "manual" ? (
                  <Button size="small" type="primary" onClick={() => publish(valuesRef.current)}>
                    {i18n.text("block.filter.apply")}
                  </Button>
                ) : null}
                {filterConf?.showClear !== false ? (
                  <Button size="small" onClick={handleClear}>
                    {i18n.text("block.filter.clear")}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </BlockFrame>
  );
};

const FilterFieldItem = (props: FilterControlProps & {
  column?: { dbId: string; dbTableId: string; column: string };
}) => {
  const { field, column, ...rest } = props;
  const columnBacked = !field.custom && field.kind !== "custom";
  const { values, loading } = useDistinctValues(columnBacked ? column : undefined);
  const options = columnBacked
    ? values.map((item) => ({ label: item, value: item }))
    : field.options || [];
  return (
    <FilterControl
      {...rest}
      field={field}
      options={options}
      loading={loading && columnBacked}
    />
  );
};

interface FilterControlProps {
  field: BlockOptions.FilterField;
  operator: string;
  operators: Filter.OperatorType[];
  showKindLabel?: boolean;
  value: string;
  options?: BlockOptions.FilterFieldOption[];
  loading?: boolean;
  onCommit: (fieldId: string, value: string) => void;
  onOperatorChange: (fieldId: string, operator: string) => void;
}

const FilterControl = (props: FilterControlProps) => {
  const {
    field,
    operator,
    operators,
    showKindLabel = true,
    value,
    options: fieldOptions,
    loading,
    onCommit,
    onOperatorChange,
  } = props;
  const i18n = useI18n();
  const columnBacked = !field.custom && field.kind !== "custom";
  const control = columnBacked
    ? field.control === "multiSelect"
      ? "multiSelect"
      : "select"
    : field.control || "text";
  const placeholder =
    field.placeholder ||
    i18n.text(
      control === "select" || control === "multiSelect"
        ? "block.filter.value.select"
        : "block.filter.value.placeholder",
    );
  const selected = splitValues(value);
  const options = (fieldOptions || []).map((option) => ({
    label: option.label,
    value: option.value,
  }));
  selected.forEach((item) => {
    if (item && !options.some((option) => option.value === item)) {
      options.unshift({ label: item, value: item });
    }
  });

  const numberField = (
    current: string,
    placeholderText: string,
    onValue: (next: string) => void,
    compact?: boolean,
  ) => (
    <div
      className={classNames(styles.numberControl, {
        [styles.numberCompact]: compact,
      })}
    >
      <InputNumber
        size="small"
        controls={false}
        placeholder={placeholderText}
        value={current === "" ? null : Number(current)}
        onChange={(next) => onValue(next == null ? "" : String(next))}
      />
      {current !== "" ? (
        <button
          type="button"
          className={styles.clearBtn}
          onMouseDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onValue("");
          }}
        >
          <CloseCircleFilled />
        </button>
      ) : null}
    </div>
  );

  const renderInput = () => {
    if (operator === "between") {
      const [min, max] = filterUtil.getRangeNumbers(value);
      const numberMode = control === "number";
      const choice = control === "select" || control === "multiSelect";
      const rangeSelect = (slot: string, next: string) => (
        <Select
          size="small"
          allowClear
          showSearch
          loading={loading}
          style={{ width: "100%" }}
          placeholder={i18n.text(
            slot === "min" ? "block.filter.range.min" : "block.filter.range.max",
          )}
          options={options}
          popupMatchSelectWidth={false}
          value={next || undefined}
          onChange={(picked) =>
            onCommit(
              field.id,
              slot === "min"
                ? joinRange(picked || "", max || "")
                : joinRange(min || "", picked || ""),
            )
          }
        />
      );
      return (
        <div className={styles.range}>
          {choice ? (
            rangeSelect("min", min || "")
          ) : numberMode ? (
            numberField(
              min || "",
              i18n.text("block.filter.range.min"),
              (next) => onCommit(field.id, joinRange(next, max || "")),
              true,
            )
          ) : (
            <Input
              size="small"
              allowClear
              placeholder={i18n.text("block.filter.range.min")}
              value={min || ""}
              onChange={(e) =>
                onCommit(field.id, joinRange(e.target.value, max || ""))
              }
            />
          )}
          <span className={styles.rangeSplit}>-</span>
          {choice ? (
            rangeSelect("max", max || "")
          ) : numberMode ? (
            numberField(
              max || "",
              i18n.text("block.filter.range.max"),
              (next) => onCommit(field.id, joinRange(min || "", next)),
              true,
            )
          ) : (
            <Input
              size="small"
              allowClear
              placeholder={i18n.text("block.filter.range.max")}
              value={max || ""}
              onChange={(e) =>
                onCommit(field.id, joinRange(min || "", e.target.value))
              }
            />
          )}
        </div>
      );
    }

    if (control === "multiSelect") {
      return (
        <Select
          className={styles.control}
          size="small"
          mode="multiple"
          allowClear
          showSearch
          loading={loading}
          maxTagCount="responsive"
          placeholder={placeholder}
          options={options}
          popupMatchSelectWidth={false}
          value={splitValues(value)}
          onChange={(next) => onCommit(field.id, joinValues(next || []))}
        />
      );
    }

    if (control === "select") {
      return (
        <Select
          className={styles.control}
          size="small"
          allowClear
          showSearch
          loading={loading}
          placeholder={placeholder}
          options={options}
          popupMatchSelectWidth={false}
          value={value || undefined}
          onChange={(next) => onCommit(field.id, next || "")}
        />
      );
    }

    if (control === "number") {
      return (
        numberField(value, placeholder, (next) => onCommit(field.id, next))
      );
    }

    return (
      <Input
        className={styles.control}
        size="small"
        allowClear
        placeholder={placeholder}
        value={value}
        onChange={(e) => onCommit(field.id, e.target.value)}
      />
    );
  };

  return (
    <div className={styles.item}>
      {showKindLabel ? (
        <span
          className={classNames(styles.kind, {
            [styles.kindMetric]: field.kind === "metric",
            [styles.kindCustom]: field.kind === "custom",
          })}
        >
          {i18n.text(
            field.kind === "metric"
              ? "block.filter.kind.metric"
              : field.kind === "custom"
                ? "block.filter.kind.custom"
                : "block.filter.kind.dimension",
          )}
        </span>
      ) : null}
      <span
        className={styles.name}
        title={field.alias || field.name || field.key}
      >
        {field.alias ||
          field.name ||
          field.key ||
          i18n.text("block.filter.field.unnamed")}
      </span>
      {operators.length > 1 ? (
        <Select
          className={styles.opSelect}
          size="small"
          variant="borderless"
          popupMatchSelectWidth={false}
          value={operator}
          options={operators.map((item) => ({
            value: item,
            label: filterUtil.getSignByType(item),
          }))}
          optionRender={(option) => (
            <span>
              {option.label} {i18n.text("filter.operator." + String(option.value))}
            </span>
          )}
          onChange={(next) => onOperatorChange(field.id, next)}
        />
      ) : (
        <span className={styles.op}>
          {filterUtil.getSignByType(operator as Filter.OperatorType)}
        </span>
      )}
      {renderInput()}
    </div>
  );
};

export default Filter;
