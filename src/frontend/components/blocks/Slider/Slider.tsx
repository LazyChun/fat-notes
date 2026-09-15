import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./Slider.less";
import { BlockFrame } from "../";
import { FatForm, BlockForm } from "components";
import { Slider as AntSlider } from "antd";
import type { SliderTooltipProps } from "antd/es/slider";
import { useTriggerBlockActions } from "hooks";
import { time } from "utils";
import dayjs from "dayjs";

interface SliderProps {
  item: Block.Item;
  inConfig?: boolean;
}

const VAR_NAME_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

const clamp = (value: number, min: number, max: number) => {
  if (!Number.isFinite(value)) return min;
  if (!Number.isFinite(min) || !Number.isFinite(max)) return value;
  if (min > max) return value;
  return Math.min(max, Math.max(min, value));
};

const normalizeSliderMarks = (
  raw?: unknown,
): Record<number, React.ReactNode> | undefined => {
  if (!raw || typeof raw !== "object") return undefined;
  const entries = Object.entries(raw as Record<string, unknown>);
  if (!entries.length) return undefined;
  const next: Record<number, React.ReactNode> = {};
  for (const [k, v] of entries) {
    const key = Number(k);
    if (!Number.isFinite(key)) continue;
    if (React.isValidElement(v)) {
      next[key] = v;
      continue;
    }
    if (typeof v === "string" || typeof v === "number") {
      next[key] = String(v);
      continue;
    }
    if (v == null) continue;
    next[key] = String(v);
  }
  return Object.keys(next).length ? next : undefined;
};

interface SliderRenderProps {
  disabled: boolean;
  min?: number;
  max?: number;
  step?: number;
  dots?: boolean;
  included?: boolean;
  marks?: Record<number, React.ReactNode>;
  range?: boolean;
  reverse?: boolean;
  vertical?: boolean;
  tooltip?: SliderTooltipProps;
  value?: unknown;
  onChange?: unknown;
  onTrigger?: unknown;
}

const SliderRender = (props: SliderRenderProps) => {
  const {
    disabled,
    min,
    max,
    step,
    dots,
    included,
    marks,
    range,
    reverse,
    vertical,
    tooltip,
    value,
    onChange,
    onTrigger,
  } = props;

  return (
    <AntSlider
      disabled={disabled}
      min={min}
      max={max}
      step={step}
      dots={dots}
      included={included}
      marks={marks}
      range={range}
      reverse={reverse}
      vertical={vertical}
      tooltip={tooltip}
      value={value as never}
      onChange={(next: unknown) => {
        (onChange as unknown as (v: unknown) => void)?.(next);
        (onTrigger as unknown as (trigger: string, v: unknown) => void)?.(
          "onChange",
          next,
        );
      }}
      onChangeComplete={(next: unknown) => {
        (onTrigger as unknown as (trigger: string, v: unknown) => void)?.(
          "onChangeComplete",
          next,
        );
      }}
    />
  );
};

const Slider = (props: SliderProps) => {
  const { item, inConfig } = props;

  const sliderProperty = item.options?.slider;

  const formItemName = useMemo(() => {
    const raw = String(sliderProperty?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [sliderProperty?.varName]);

  const varName = useMemo(() => {
    const raw = String(sliderProperty?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [sliderProperty?.varName]);

  const toDimValue = (v: unknown) => {
    if (v == null) return "";
    if (typeof v === "string") return v;
    if (typeof v === "number" || typeof v === "boolean") return String(v);
    try {
      return JSON.stringify(v);
    } catch {
      return String(v);
    }
  };

  const { handleTrigger } = useTriggerBlockActions({
    blockItem: item,
    inConfig,
    dimValues: {
      varName,
      value: "",
      triggerDate: dayjs().format(time.TIME_FORMAT),
    },
  });

  const sliderMin = useMemo(() => {
    return typeof sliderProperty?.min === "number" ? sliderProperty.min : 0;
  }, [sliderProperty?.min]);

  const sliderMax = useMemo(() => {
    return typeof sliderProperty?.max === "number" ? sliderProperty.max : 100;
  }, [sliderProperty?.max]);

  const isRange = !!sliderProperty?.range;

  const formItemInitialValue = useMemo(() => {
    const raw = sliderProperty?.defaultValue;

    if (isRange) {
      if (Array.isArray(raw) && raw.length === 2) {
        const a = typeof raw[0] === "number" ? raw[0] : sliderMin;
        const b = typeof raw[1] === "number" ? raw[1] : sliderMax;
        return [
          clamp(a, sliderMin, sliderMax),
          clamp(b, sliderMin, sliderMax),
        ] as [number, number];
      }
      if (typeof raw === "number") {
        const v = clamp(raw, sliderMin, sliderMax);
        return [v, v] as [number, number];
      }
      return undefined;
    }

    if (typeof raw === "number") {
      return clamp(raw, sliderMin, sliderMax);
    }
    if (Array.isArray(raw) && raw.length) {
      const v = typeof raw[0] === "number" ? raw[0] : sliderMin;
      return clamp(v, sliderMin, sliderMax);
    }
    return undefined;
  }, [isRange, sliderMax, sliderMin, sliderProperty?.defaultValue]);

  const marks = useMemo(() => {
    return normalizeSliderMarks(sliderProperty?.marks);
  }, [sliderProperty?.marks]);

  const tooltip = useMemo((): SliderTooltipProps | undefined => {
    const t = sliderProperty?.tooltip;
    if (!t) return undefined;
    const open = typeof t.open === "boolean" ? t.open : undefined;
    const placement =
      typeof t.placement === "string"
        ? (t.placement as SliderTooltipProps["placement"])
        : undefined;
    if (open == null && !placement) return undefined;
    return { open, placement };
  }, [sliderProperty?.tooltip]);

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockForm>
          <FatForm.Item
            name={formItemName}
            label={sliderProperty?.formItemLabel}
            initialValue={formItemInitialValue}
          >
            <SliderRender
              disabled={!!sliderProperty?.disabled}
              min={sliderProperty?.min}
              max={sliderProperty?.max}
              step={sliderProperty?.step}
              dots={sliderProperty?.dots}
              included={sliderProperty?.included}
              marks={marks}
              range={sliderProperty?.range}
              reverse={sliderProperty?.reverse}
              vertical={sliderProperty?.vertical}
              tooltip={tooltip}
              onTrigger={(trigger: string, nextValue: unknown) => {
                handleTrigger(trigger, undefined, {
                  varName,
                  value: toDimValue(nextValue),
                  triggerDate: dayjs().format(time.TIME_FORMAT),
                });
              }}
            />
          </FatForm.Item>
        </BlockForm>
      </div>
    </BlockFrame>
  );
};

export default Slider;
