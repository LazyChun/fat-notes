import React, { useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./ColorPicker.less";
import { BlockFrame } from "../";
import { ColorPicker as AntColorPicker } from "antd";
import { FatForm, BlockForm } from "components";
import { useBlockFormRules } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchValidateRules,
  type ValidateRuleItem,
} from "reducers/settings/componentConfSlice";

interface ColorPickerProps {
  item: Block.Item;
  inConfig?: boolean;
}

const VAR_NAME_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

const isColorFormat = (raw?: unknown): raw is "hex" | "rgb" | "hsb" => {
  return raw === "hex" || raw === "rgb" || raw === "hsb";
};

const isTriggerType = (raw?: unknown): raw is "hover" | "click" => {
  return raw === "hover" || raw === "click";
};

const normalizeColorValue = (raw?: unknown): string | undefined => {
  if (typeof raw === "string") {
    const v = raw.trim();
    return v ? v : undefined;
  }
  return undefined;
};

const ColorPicker = (props: ColorPickerProps) => {
  const { item, inConfig } = props;
  const colorPickerProperty = item.options?.colorPicker;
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
    const raw = String(colorPickerProperty?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [colorPickerProperty?.varName]);

  const validateRuleById = useMemo(() => {
    const map = new Map<string, ValidateRuleItem>();
    (validateRulesList || []).forEach((r) => map.set(r.id, r));
    return map;
  }, [validateRulesList]);

  const formItemRules = useBlockFormRules({
    validateRuleIds: colorPickerProperty?.validateRuleIds,
    validateRuleById,
  });

  const validateTrigger = useMemo(() => {
    const raw = colorPickerProperty?.validateTrigger;
    if (!raw || raw.length === 0) return ["onChange"];
    const normalized = raw
      .map((t) => String(t || "").trim())
      .filter((t) => !!t);
    if (normalized.length === 0) return ["onChange"];
    return Array.from(new Set(normalized));
  }, [colorPickerProperty?.validateTrigger]);

  const formItemInitialValue = useMemo(() => {
    return normalizeColorValue(colorPickerProperty?.defaultValue);
  }, [colorPickerProperty?.defaultValue]);

  const antdFormat = useMemo(() => {
    return isColorFormat(colorPickerProperty?.format)
      ? colorPickerProperty.format
      : undefined;
  }, [colorPickerProperty?.format]);

  const antdDefaultFormat = useMemo(() => {
    return isColorFormat(colorPickerProperty?.defaultFormat)
      ? colorPickerProperty.defaultFormat
      : undefined;
  }, [colorPickerProperty?.defaultFormat]);

  const antdTrigger = useMemo(() => {
    return isTriggerType(colorPickerProperty?.trigger)
      ? colorPickerProperty.trigger
      : undefined;
  }, [colorPickerProperty?.trigger]);

  const antdOpen = useMemo(() => {
    return typeof colorPickerProperty?.open === "boolean"
      ? colorPickerProperty.open
      : undefined;
  }, [colorPickerProperty?.open]);

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockForm>
          <FatForm.Item
            name={formItemName}
            label={colorPickerProperty?.formItemLabel}
            initialValue={formItemInitialValue}
            validateFirst={true}
            rules={formItemRules}
            validateTrigger={validateTrigger}
            getValueFromEvent={(color: unknown, hex: unknown) => {
              if (typeof hex === "string") return hex;
              if (typeof color === "string") return color;
              return undefined;
            }}
          >
            <AntColorPicker
              allowClear={colorPickerProperty?.allowClear ?? true}
              disabled={!!colorPickerProperty?.disabled}
              open={antdOpen}
              size={colorPickerProperty?.size}
              format={antdFormat}
              defaultFormat={antdDefaultFormat}
              mode={colorPickerProperty?.mode as unknown as "single"}
              placement={
                colorPickerProperty?.placement as unknown as "bottomLeft"
              }
              presets={
                colorPickerProperty?.presets as unknown as React.ComponentProps<
                  typeof AntColorPicker
                >["presets"]
              }
              showText={!!colorPickerProperty?.showText}
              trigger={antdTrigger}
              arrow={
                colorPickerProperty?.arrow as unknown as React.ComponentProps<
                  typeof AntColorPicker
                >["arrow"]
              }
              disabledAlpha={!!colorPickerProperty?.disabledAlpha}
              disabledFormat={!!colorPickerProperty?.disabledFormat}
              destroyOnHidden={
                !!(
                  colorPickerProperty?.destroyOnHidden ??
                  colorPickerProperty?.destroyTooltipOnHide
                )
              }
            />
          </FatForm.Item>
        </BlockForm>
      </div>
    </BlockFrame>
  );
};

export default ColorPicker;
