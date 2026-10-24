import React, { useEffect, useMemo, useRef } from "react";
import classNames from "classnames";
import { Button, Input, InputNumber } from "antd";
import { useSafeState } from "ahooks";
import styles from "./Variable.less";
import OptionSelect from "./OptionSelect";
import { BlockFrame } from "../";
import { useDistinctValues, useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { setBoardVariables } from "reducers/board/boardVariableSlice";
import { resolveVariableDimensionQuery } from "@/utils/boardVariable";
import { filter as filterUtil } from "utils";

const NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

interface VariableProps {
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

const initialValue = (item: BlockOptions.VariableItem) => {
  const raw = String(item.defaultValue || "");
  if (item.control !== "multiSelect") {
    return raw;
  }
  if (!raw || raw.includes(filterUtil.valuesSplit())) {
    return raw;
  }
  return joinValues(
    raw
      .split(",")
      .map((part) => part.trim())
      .filter((part) => part !== ""),
  );
};

const readInitialValues = (list: BlockOptions.VariableItem[]) => {
  const next: Record<string, string> = {};
  list.forEach((variable) => {
    next[variable.id] = initialValue(variable);
  });
  return next;
};

const toStoredDefault = (item: BlockOptions.VariableItem, runtime: string) => {
  if (item.control === "multiSelect") {
    return splitValues(runtime).join(",");
  }
  return runtime;
};

const carouselSeconds = (interval?: number) => {
  const seconds = Number(interval);
  if (!Number.isFinite(seconds) || seconds < 1) {
    return 5;
  }
  return Math.round(seconds);
};

const nextCarouselValue = (
  current: string,
  options: { value: string }[],
) => {
  const values: string[] = [];
  const seen = new Set<string>();
  options.forEach((option) => {
    const value = String(option.value ?? "");
    if (!value.trim() || seen.has(value)) {
      return;
    }
    seen.add(value);
    values.push(value);
  });
  if (values.length === 0) {
    return "";
  }
  const index = values.indexOf(current);
  const next = values[(index + 1) % values.length];
  return next === current ? "" : next;
};

const Variable = (props: VariableProps) => {
  const { item, inConfig } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const runtimeValues = useAppSelector(
    (state) => state.boardVariable.values[item.boardId],
  );
  const conf = item.options?.variable;
  const items = conf?.items || [];
  const applyMode = conf?.applyMode || "instant";
  const [values, setValues] = useSafeState<Record<string, string>>(() => {
    const next = readInitialValues(items);
    if (!inConfig && runtimeValues) {
      items.forEach((variable) => {
        const name = String(variable.name || "").trim();
        if (
          NAME_RE.test(name) &&
          Object.prototype.hasOwnProperty.call(runtimeValues, name)
        ) {
          next[variable.id] = runtimeValues[name] || "";
        }
      });
    }
    return next;
  });
  const valuesRef = useRef<Record<string, string>>(values);
  const appliedRef = useRef<Record<string, string>>({});
  const publishTimerRef = useRef<number | undefined>(undefined);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const inConfigRef = useRef(!!inConfig);
  inConfigRef.current = !!inConfig;

  const fieldKey = useMemo(() => {
    return items
      .map(
        (variable) =>
          `${variable.id}:${variable.name || ""}:${variable.defaultValue || ""}:${variable.control || ""}:${(variable.options || [])
            .map((option) => `${option.label}|${option.value}`)
            .join(",")}`,
      )
      .join("|");
  }, [items]);

  useEffect(() => {
    const next: Record<string, string> = {};
    const alive: Record<string, string> = {};
    items.forEach((variable) => {
      const signature = `${variable.name || ""}\n${variable.defaultValue || ""}\n${variable.control || ""}`;
      const previous = appliedRef.current[variable.id];
      const current = valuesRef.current[variable.id];
      if (
        inConfig ||
        current === undefined ||
        (previous !== undefined && previous !== signature)
      ) {
        next[variable.id] = initialValue(variable);
      } else {
        next[variable.id] = current;
      }
      alive[variable.id] = signature;
    });
    appliedRef.current = alive;
    valuesRef.current = next;
    setValues(next);
  }, [fieldKey, inConfig]);

  const publishValues = (next: Record<string, string>) => {
    if (inConfigRef.current || !item.boardId) {
      return;
    }
    const payload: Record<string, string> = {};
    itemsRef.current.forEach((variable) => {
      const name = String(variable.name || "").trim();
      if (!NAME_RE.test(name)) {
        return;
      }
      payload[name] = next[variable.id] || "";
    });
    dispatch(
      setBoardVariables({
        boardId: item.boardId,
        values: payload,
      }),
    );
  };

  const writeDefault = (variableId: string, runtime: string) => {
    const nextItems = items.map((variable) => {
      if (variable.id !== variableId) {
        return variable;
      }
      return {
        ...variable,
        defaultValue: toStoredDefault(variable, runtime),
      };
    });
    dispatch(
      onUpdateEditBlock({
        path: "options.variable",
        value: {
          applyMode: "instant",
          ...conf,
          items: nextItems,
        },
      }),
    );
  };

  const commit = (variableId: string, runtime: string) => {
    const next = { ...valuesRef.current, [variableId]: runtime };
    valuesRef.current = next;
    setValues(next);
    if (inConfig) {
      writeDefault(variableId, runtime);
      return;
    }
    if (applyMode !== "instant") {
      return;
    }
    window.clearTimeout(publishTimerRef.current);
    publishTimerRef.current = window.setTimeout(() => publishValues(next), 300);
  };

  const publishName = (variableId: string, runtime: string) => {
    if (inConfigRef.current || !item.boardId) {
      return;
    }
    const variable = itemsRef.current.find((current) => current.id === variableId);
    const name = String(variable?.name || "").trim();
    if (!variable || !NAME_RE.test(name)) {
      return;
    }
    dispatch(
      setBoardVariables({
        boardId: item.boardId,
        values: { [name]: runtime },
      }),
    );
  };

  const rotate = (variableId: string, runtime: string) => {
    const next = { ...valuesRef.current, [variableId]: runtime };
    valuesRef.current = next;
    setValues(next);
    publishName(variableId, runtime);
  };

  const handleClear = () => {
    const next: Record<string, string> = {};
    items.forEach((variable) => {
      next[variable.id] = "";
    });
    valuesRef.current = next;
    setValues(next);
    if (inConfig) {
      dispatch(
        onUpdateEditBlock({
          path: "options.variable",
          value: {
            applyMode: "instant",
            ...conf,
            items: items.map((variable) => ({ ...variable, defaultValue: "" })),
          },
        }),
      );
      return;
    }
    publishValues(next);
  };

  useEffect(() => {
    if (inConfig || items.length === 0) {
      return;
    }
    publishValues(valuesRef.current);
  }, [fieldKey, inConfig, items.length]);

  useEffect(() => {
    return () => window.clearTimeout(publishTimerRef.current);
  }, []);

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        {items.length === 0 ? (
          <div className={styles.empty}>{i18n.text("block.variable.empty")}</div>
        ) : (
          <div className={styles.bar}>
            {items.map((variable) => (
              <VariableField
                key={variable.id}
                variable={variable}
                value={values[variable.id] || ""}
                onCommit={commit}
                onRotate={rotate}
              />
            ))}
            {applyMode === "manual" || conf?.showClear !== false ? (
              <div className={styles.actions}>
                {!inConfig && applyMode === "manual" ? (
                  <Button
                    size="small"
                    type="primary"
                    onClick={() => publishValues(valuesRef.current)}
                  >
                    {i18n.text("block.filter.apply")}
                  </Button>
                ) : null}
                {conf?.showClear !== false ? (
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

interface VariableFieldProps {
  variable: BlockOptions.VariableItem;
  value: string;
  onCommit: (variableId: string, value: string) => void;
  onRotate: (variableId: string, value: string) => void;
}

const choiceControl = (control?: BlockOptions.VariableControl) => {
  return control === "select" || control === "multiSelect";
};

const VariableField = (props: VariableFieldProps) => {
  const { variable, value, onCommit, onRotate } = props;
  const dsItems = useAppSelector((state) => state.ds.sources);
  const dbItems = useAppSelector((state) => state.db.items);
  const dimension = choiceControl(variable.control) && variable.optionSource === "dimension";
  const { values, loading } = useDistinctValues(
    dimension
      ? resolveVariableDimensionQuery(variable, dsItems, dbItems)
      : undefined,
  );
  const options = dimension
    ? values
        .map((item) => String(item ?? "").trim())
        .filter((item) => item !== "")
        .map((item) => ({ label: item, value: item }))
    : (variable.options || []).map((option) => ({
        label: option.label,
        value: option.value,
      }));
  return (
    <VariableControl
      variable={variable}
      value={value}
      options={options}
      loading={dimension && loading}
      onCommit={onCommit}
      onRotate={onRotate}
    />
  );
};

interface VariableControlProps {
  variable: BlockOptions.VariableItem;
  value: string;
  options: { label?: string; value: string }[];
  loading?: boolean;
  onCommit: (variableId: string, value: string) => void;
  onRotate: (variableId: string, value: string) => void;
}

const VariableControl = (props: VariableControlProps) => {
  const { variable, value, options, loading, onCommit, onRotate } = props;
  const optionsRef = useRef(options);
  const valueRef = useRef(value);
  const onRotateRef = useRef(onRotate);
  const timerRef = useRef<number | undefined>(undefined);
  optionsRef.current = options;
  valueRef.current = value;
  onRotateRef.current = onRotate;
  const hasChoices = options.some((option) =>
    String(option.value || "").trim(),
  );
  const carouselOn =
    variable.control === "select" && variable.carousel === true;
  const intervalMs = carouselSeconds(variable.carouselInterval) * 1000;

  const restartTimer = () => {
    window.clearInterval(timerRef.current);
    timerRef.current = undefined;
    const ready = optionsRef.current.some((option) =>
      String(option.value || "").trim(),
    );
    if (!carouselOn || !ready) {
      return;
    }
    timerRef.current = window.setInterval(() => {
      const next = nextCarouselValue(valueRef.current, optionsRef.current);
      if (!next) {
        return;
      }
      onRotateRef.current(variable.id, next);
    }, intervalMs);
  };
  const restartTimerRef = useRef(restartTimer);
  restartTimerRef.current = restartTimer;

  useEffect(() => {
    restartTimerRef.current();
    return () => window.clearInterval(timerRef.current);
  }, [carouselOn, hasChoices, intervalMs, variable.id]);

  const commitValue = (next: string) => {
    onCommit(variable.id, next);
    if (carouselOn) {
      valueRef.current = next;
      restartTimerRef.current();
    }
  };
  const i18n = useI18n();
  const control = variable.control || "text";
  const placeholder =
    variable.placeholder ||
    i18n.text(
      control === "select" || control === "multiSelect"
        ? "block.filter.value.select"
        : "block.variable.value.placeholder",
    );
  const name = variable.name || "value";
  const label = String(variable.label || "").trim();
  const showName = variable.showName !== false;

  const renderInput = () => {
    const allowCustom = variable.allowCustom !== false;
    const hasOptions = options.some((option) => option.value);

    if (control === "multiSelect" || control === "select") {
      return (
        <OptionSelect
          className={styles.control}
          multiple={control === "multiSelect"}
          allowCustom={allowCustom}
          loading={loading}
          placeholder={placeholder}
          options={options}
          separator={filterUtil.valuesSplit()}
          value={value}
          onChange={commitValue}
        />
      );
    }

    if (hasOptions && control !== "number") {
      return (
        <OptionSelect
          className={styles.control}
          allowCustom={allowCustom}
          loading={loading}
          placeholder={placeholder}
          options={options}
          value={value}
          onChange={commitValue}
        />
      );
    }

    if (control === "number") {
      return (
        <InputNumber
          className={styles.control}
          size="small"
          controls={false}
          placeholder={placeholder}
          value={value === "" ? null : Number(value)}
          onChange={(next) => onCommit(variable.id, next == null ? "" : String(next))}
        />
      );
    }

    return (
      <Input
        className={styles.control}
        size="small"
        allowClear
        placeholder={placeholder}
        value={value}
        onChange={(event) => onCommit(variable.id, event.target.value)}
      />
    );
  };

  return (
    <div className={styles.item}>
      {showName ? (
        <span className={styles.varName} title={`$${name}`}>
          ${name}
        </span>
      ) : null}
      {label ? (
        <span className={styles.label} title={label}>
          {label}
        </span>
      ) : null}
      {renderInput()}
    </div>
  );
};

export default Variable;
