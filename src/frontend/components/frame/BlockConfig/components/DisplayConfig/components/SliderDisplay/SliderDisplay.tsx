import React, { useEffect, useMemo, useState } from "react";
import classNames from "classnames";
import styles from "./SliderDisplay.less";
import {
  DisplayCollapse,
  DisplayBox,
  DisplayHighLight,
  PanelDisplay,
  RelateLabelDisplay,
  VarNameInput,
} from "../Common";
import { FatForm, IconButton } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Button, Input, InputNumber, Select, Space, Switch } from "antd";
import { DeleteOutlined } from "@ant-design/icons";
import { basic } from "utils";

interface MarkItem {
  id: string;
  value?: number;
  label?: string;
}

const clamp = (value: number, min: number, max: number) => {
  if (!Number.isFinite(value)) return min;
  if (!Number.isFinite(min) || !Number.isFinite(max)) return value;
  if (min > max) return value;
  return Math.min(max, Math.max(min, value));
};

const normalizeMarksItems = (marks?: Record<number, unknown>) => {
  if (!marks) return [] as MarkItem[];
  const entries = Object.entries(marks as Record<string, unknown>)
    .map(([k, v]) => ({ value: Number(k), label: v }))
    .filter((it) => Number.isFinite(it.value));
  entries.sort((a, b) => (a.value as number) - (b.value as number));
  return entries.map((it) => ({
    id: basic.uuid(),
    value: it.value as number,
    label: it.label == null ? "" : String(it.label),
  }));
};

const buildMarksObject = (
  items: MarkItem[],
  minValue: number,
  maxValue: number,
) => {
  const next: Record<number, string> = {};
  for (const it of items) {
    if (typeof it.value !== "number" || !Number.isFinite(it.value)) continue;
    const v = clamp(it.value, minValue, maxValue);
    next[v] = String(it.label ?? "");
  }
  return Object.keys(next).length ? next : undefined;
};

const SliderDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const sliderConf = currentBlock?.options?.slider;
  const sliderId = currentBlock?.id;

  const tooltipOpenOptions = useMemo(() => {
    return [
      {
        value: "auto" as const,
        label: i18n.text("block.slider.config.tooltipOpen.auto"),
      },
      {
        value: "open" as const,
        label: i18n.text("block.slider.config.tooltipOpen.open"),
      },
      {
        value: "close" as const,
        label: i18n.text("block.slider.config.tooltipOpen.close"),
      },
    ];
  }, [i18n]);

  const tooltipPlacementOptions = useMemo(() => {
    return [
      { value: "top", label: i18n.text("block.slider.config.placement.top") },
      {
        value: "bottom",
        label: i18n.text("block.slider.config.placement.bottom"),
      },
      {
        value: "left",
        label: i18n.text("block.slider.config.placement.left"),
      },
      {
        value: "right",
        label: i18n.text("block.slider.config.placement.right"),
      },
      {
        value: "topLeft",
        label: i18n.text("block.slider.config.placement.topLeft"),
      },
      {
        value: "topRight",
        label: i18n.text("block.slider.config.placement.topRight"),
      },
      {
        value: "bottomLeft",
        label: i18n.text("block.slider.config.placement.bottomLeft"),
      },
      {
        value: "bottomRight",
        label: i18n.text("block.slider.config.placement.bottomRight"),
      },
    ];
  }, [i18n]);

  const isRange = !!sliderConf?.range;
  const minValue = typeof sliderConf?.min === "number" ? sliderConf.min : 0;
  const maxValue = typeof sliderConf?.max === "number" ? sliderConf.max : 100;

  const [marksItems, setMarksItems] = useState<MarkItem[]>([]);

  useEffect(() => {
    setMarksItems(
      normalizeMarksItems(
        sliderConf?.marks as unknown as Record<number, unknown>,
      ),
    );
  }, [sliderId]);

  const normalizedDefaultValue = useMemo(() => {
    const d = sliderConf?.defaultValue;
    if (isRange) {
      if (Array.isArray(d) && d.length === 2) {
        return [
          typeof d[0] === "number" ? d[0] : undefined,
          typeof d[1] === "number" ? d[1] : undefined,
        ] as [number | undefined, number | undefined];
      }
      if (typeof d === "number") return [d, d] as [number, number];
      return [undefined, undefined] as [undefined, undefined];
    }
    if (typeof d === "number") return d;
    if (Array.isArray(d) && d.length) {
      const v = d[0];
      return typeof v === "number" ? v : undefined;
    }
    return undefined;
  }, [isRange, sliderConf?.defaultValue]);

  const tooltipOpenValue = useMemo(() => {
    const open = sliderConf?.tooltip?.open;
    if (open === true) return "open" as const;
    if (open === false) return "close" as const;
    return "auto" as const;
  }, [sliderConf?.tooltip?.open]);

  const handleToggleRange = (checked: boolean) => {
    const prev = sliderConf?.defaultValue;
    const nextDefaultValue = (() => {
      if (checked) {
        if (Array.isArray(prev) && prev.length === 2) {
          return prev as [number, number];
        }
        if (typeof prev === "number") return [prev, prev] as [number, number];
        return [minValue, maxValue] as [number, number];
      }
      if (Array.isArray(prev) && prev.length) {
        const v = prev[0];
        return typeof v === "number" ? v : undefined;
      }
      if (typeof prev === "number") return prev;
      return undefined;
    })();

    dispatch(
      onUpdateEditBlock({
        path: "options.slider.range",
        value: checked,
      }),
    );
    dispatch(
      onUpdateEditBlock({
        path: "options.slider.defaultValue",
        value: nextDefaultValue,
      }),
    );
  };

  const handleUpdateMarksItems = (nextItems: MarkItem[]) => {
    setMarksItems(nextItems);
    dispatch(
      onUpdateEditBlock({
        path: "options.slider.marks",
        value: buildMarksObject(nextItems, minValue, maxValue),
      }),
    );
  };

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.input.config.basic")}>
        <FatForm>
          <VarNameInput baseKey={"slider"} />

          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.input.config.formItemLabel")}
              </DisplayHighLight>
            }
          >
            <Input
              allowClear={true}
              value={sliderConf?.formItemLabel || ""}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.slider.formItemLabel",
                    value: e.target.value || undefined,
                  }),
                )
              }
            />
          </FatForm.Item>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.slider.config.range")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!sliderConf?.range}
                onChange={handleToggleRange}
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.input.config.defaultValue")}
                </DisplayHighLight>
              }
            >
              {isRange ? (
                <Space>
                  <InputNumber
                    style={{ width: 120 }}
                    value={
                      Array.isArray(normalizedDefaultValue)
                        ? normalizedDefaultValue[0]
                        : undefined
                    }
                    onChange={(v) => {
                      const prev = sliderConf?.defaultValue;
                      const a = typeof v === "number" ? v : undefined;
                      const b =
                        Array.isArray(prev) &&
                        prev.length === 2 &&
                        typeof prev[1] === "number"
                          ? prev[1]
                          : maxValue;
                      dispatch(
                        onUpdateEditBlock({
                          path: "options.slider.defaultValue",
                          value: [a ?? minValue, b] as [number, number],
                        }),
                      );
                    }}
                  />
                  <InputNumber
                    style={{ width: 120 }}
                    value={
                      Array.isArray(normalizedDefaultValue)
                        ? normalizedDefaultValue[1]
                        : undefined
                    }
                    onChange={(v) => {
                      const prev = sliderConf?.defaultValue;
                      const a =
                        Array.isArray(prev) &&
                        prev.length === 2 &&
                        typeof prev[0] === "number"
                          ? prev[0]
                          : minValue;
                      const b = typeof v === "number" ? v : undefined;
                      dispatch(
                        onUpdateEditBlock({
                          path: "options.slider.defaultValue",
                          value: [a, b ?? maxValue] as [number, number],
                        }),
                      );
                    }}
                  />
                </Space>
              ) : (
                <InputNumber
                  style={{ width: 240 }}
                  value={
                    typeof normalizedDefaultValue === "number"
                      ? normalizedDefaultValue
                      : undefined
                  }
                  onChange={(v) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.slider.defaultValue",
                        value: typeof v === "number" ? v : undefined,
                      }),
                    )
                  }
                />
              )}
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.input.config.min")}
                </DisplayHighLight>
              }
            >
              <InputNumber
                style={{ width: 240 }}
                value={
                  typeof sliderConf?.min === "number"
                    ? sliderConf.min
                    : undefined
                }
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.slider.min",
                      value: typeof v === "number" ? v : undefined,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.input.config.max")}
                </DisplayHighLight>
              }
            >
              <InputNumber
                style={{ width: 240 }}
                value={
                  typeof sliderConf?.max === "number"
                    ? sliderConf.max
                    : undefined
                }
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.slider.max",
                      value: typeof v === "number" ? v : undefined,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.input.config.step")}
                </DisplayHighLight>
              }
            >
              <InputNumber
                style={{ width: 240 }}
                value={
                  typeof sliderConf?.step === "number" ? sliderConf.step : null
                }
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.slider.step",
                      value: typeof v === "number" ? v : null,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <Space>
              <FatForm.Item
                label={
                  <DisplayHighLight>
                    {i18n.text("block.slider.config.dots")}
                  </DisplayHighLight>
                }
              >
                <Switch
                  checked={!!sliderConf?.dots}
                  onChange={(checked) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.slider.dots",
                        value: checked,
                      }),
                    )
                  }
                />
              </FatForm.Item>
              <FatForm.Item
                label={
                  <DisplayHighLight>
                    {i18n.text("block.slider.config.included")}
                  </DisplayHighLight>
                }
              >
                <Switch
                  checked={!!sliderConf?.included}
                  onChange={(checked) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.slider.included",
                        value: checked,
                      }),
                    )
                  }
                />
              </FatForm.Item>
            </Space>
          </DisplayBox>

          <DisplayBox>
            <Space>
              <FatForm.Item
                label={
                  <DisplayHighLight>
                    {i18n.text("block.slider.config.reverse")}
                  </DisplayHighLight>
                }
              >
                <Switch
                  checked={!!sliderConf?.reverse}
                  onChange={(checked) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.slider.reverse",
                        value: checked,
                      }),
                    )
                  }
                />
              </FatForm.Item>
              <FatForm.Item
                label={
                  <DisplayHighLight>
                    {i18n.text("block.slider.config.vertical")}
                  </DisplayHighLight>
                }
              >
                <Switch
                  checked={!!sliderConf?.vertical}
                  onChange={(checked) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.slider.vertical",
                        value: checked,
                      }),
                    )
                  }
                />
              </FatForm.Item>
            </Space>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.slider.config.disabled")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!sliderConf?.disabled}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.slider.disabled",
                      value: checked,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.slider.config.tooltipOpen")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={tooltipOpenValue}
                options={tooltipOpenOptions}
                onChange={(v) => {
                  const nextOpen =
                    v === "open" ? true : v === "close" ? false : undefined;
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.slider.tooltip",
                      value: {
                        ...(sliderConf?.tooltip || {}),
                        open: nextOpen,
                      },
                    }),
                  );
                }}
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.slider.config.tooltipPlacement")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: 240 }}
                value={sliderConf?.tooltip?.placement || "top"}
                options={tooltipPlacementOptions}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.slider.tooltip",
                      value: {
                        ...(sliderConf?.tooltip || {}),
                        placement: v,
                      },
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>
        </FatForm>
      </DisplayCollapse>

      <DisplayCollapse title={i18n.text("block.slider.config.marks")}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {marksItems.map((mark) => {
            return (
              <DisplayBox key={mark.id}>
                <Space style={{ width: "100%" }} size={8}>
                  <InputNumber
                    style={{ width: 160 }}
                    min={minValue}
                    max={maxValue}
                    value={
                      typeof mark.value === "number" ? mark.value : undefined
                    }
                    placeholder={i18n.text("block.slider.config.marks.value")}
                    onChange={(v) => {
                      const next = marksItems.map((it) =>
                        it.id === mark.id
                          ? {
                              ...it,
                              value: typeof v === "number" ? v : undefined,
                            }
                          : it,
                      );
                      handleUpdateMarksItems(next);
                    }}
                  />
                  <Input
                    allowClear={true}
                    placeholder={i18n.text("block.slider.config.marks.label")}
                    value={mark.label || ""}
                    onChange={(e) => {
                      const next = marksItems.map((it) =>
                        it.id === mark.id
                          ? { ...it, label: e.target.value }
                          : it,
                      );
                      handleUpdateMarksItems(next);
                    }}
                  />
                  <IconButton
                    size={24}
                    type="icon"
                    onClick={() => {
                      const next = marksItems.filter((it) => it.id !== mark.id);
                      handleUpdateMarksItems(next);
                    }}
                  >
                    <DeleteOutlined />
                  </IconButton>
                </Space>
              </DisplayBox>
            );
          })}
          <Button
            type="dashed"
            onClick={() => {
              const next = marksItems.concat({
                id: basic.uuid(),
                value: undefined,
                label: "",
              });
              handleUpdateMarksItems(next);
            }}
          >
            {i18n.text("block.slider.config.marks.add")}
          </Button>
        </div>
      </DisplayCollapse>
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default SliderDisplay;
