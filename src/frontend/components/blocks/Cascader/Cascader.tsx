/*
 * @Author: zhangchun
 * @Date: 2026-09-15 22:59:23
 * @Last Modified by:   zhangchun
 * @Last Modified time: 2026-09-15 22:59:23
 */
import React, { useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./Cascader.less";
import { BlockFrame } from "../";
import { Cascader as AntCascader } from "antd";
import { Icon, FatForm, BlockForm } from "components";
import { IconType } from "enums";
import * as AntIcons from "@ant-design/icons";
import { useI18n, useBlockFormRules } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchIcons,
  fetchValidateRules,
  type IconItem,
  type ValidateRuleItem,
} from "reducers/settings/componentConfSlice";

interface CascaderProps {
  item: Block.Item;
  inConfig?: boolean;
}

const renderAffix = (raw?: string) => {
  const v = String(raw || "").trim();
  if (!v) return undefined;
  const iconPrefix = "[icon]";
  if (v.startsWith(iconPrefix)) {
    const iconName = v.slice(iconPrefix.length).trim();
    if (!iconName) return undefined;
    return { iconName };
  }
  return v;
};

const iconTypeValues = Object.values(IconType) as string[];

const antIconMap = AntIcons as unknown as Record<
  string,
  React.ComponentType<{ style?: React.CSSProperties }>
>;

const renderIconItem = (item: IconItem) => {
  if (item.icon) {
    return (
      <span
        style={{
          display: "inline-flex",
          width: 16,
          height: 16,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
        dangerouslySetInnerHTML={{ __html: item.icon }}
      />
    );
  }
  if (item.iconType === "builtin") {
    const C = antIconMap[item.name];
    if (!C) return undefined;
    return <C style={{ fontSize: 14 }} />;
  }
  return undefined;
};

const VAR_NAME_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

const normalizeValue = (raw: unknown, multiple: boolean) => {
  if (!raw) return undefined;
  if (!Array.isArray(raw)) return undefined;

  const isPrimitive = (v: unknown): v is string | number =>
    typeof v === "string" || typeof v === "number";

  const normalizePath = (path: unknown[]) => {
    const normalized = path.filter(isPrimitive);
    return normalized.length ? normalized : undefined;
  };

  if (multiple) {
    const isPathArray = raw.every((v) => Array.isArray(v));
    if (isPathArray) {
      const paths = (raw as unknown[][])
        .map((p) => normalizePath(p))
        .filter((p): p is NonNullable<typeof p> => !!p);
      return paths.length ? paths : undefined;
    }
    const singlePath = normalizePath(raw);
    return singlePath ? [singlePath] : undefined;
  }

  const first = raw[0];
  if (Array.isArray(first)) {
    const path = normalizePath(first as unknown[]);
    return path || undefined;
  }
  return normalizePath(raw);
};

interface CascaderRenderProps {
  options: BlockOptions.CascaderOption[];
  multiple: boolean;
  placeholder?: string;
  allowClear: boolean;
  autoClearSearchValue?: boolean;
  changeOnSelect: boolean;
  defaultOpen: boolean;
  expandIcon?: React.ReactNode;
  expandTrigger?: BlockOptions.CascaderExpandTrigger;
  maxTagCount?: number | "responsive";
  maxTagPlaceholder?: string;
  maxTagTextLength?: number;
  open?: boolean;
  placement?: BlockOptions.CascaderPlacement;
  size?: "small" | "middle" | "large";
  status?: "error" | "warning";
  variant?: "outlined" | "borderless" | "filled" | "underlined";
  showCheckedStrategy?: BlockOptions.CascaderShowCheckedStrategy;
  showSearch?: boolean | BlockOptions.CascaderShowSearch;
  suffixIcon?: React.ReactNode;
  disabled: boolean;
  value?: unknown;
  onChange?: unknown;
  onBlur?: unknown;
}

const CascaderRender = (props: CascaderRenderProps) => {
  const {
    options,
    multiple,
    placeholder,
    allowClear,
    autoClearSearchValue,
    changeOnSelect,
    defaultOpen,
    expandIcon,
    expandTrigger,
    maxTagCount,
    maxTagPlaceholder,
    maxTagTextLength,
    open,
    placement,
    size,
    status,
    variant,
    showCheckedStrategy,
    showSearch,
    suffixIcon,
    disabled,
    value,
    onChange,
    onBlur,
  } = props;

  const { status: fieldStatus } = FatForm.Item.useStatus();
  const hasError = fieldStatus === "error";

  const antdVariant = useMemo(() => {
    const v = variant;
    if (v === "underlined") return "outlined";
    return v as "outlined" | "filled" | "borderless" | undefined;
  }, [variant]);

  const antdShowCheckedStrategy = useMemo(() => {
    const v = showCheckedStrategy;
    if (v === "SHOW_PARENT") return AntCascader.SHOW_PARENT;
    if (v === "SHOW_CHILD") return AntCascader.SHOW_CHILD;
    return v as unknown as React.ComponentProps<
      typeof AntCascader
    >["showCheckedStrategy"];
  }, [showCheckedStrategy]);

  const normalizedValue = useMemo(() => {
    return normalizeValue(value, multiple);
  }, [multiple, value]);

  const maxTagPlaceholderNode = useMemo(() => {
    const v = String(maxTagPlaceholder || "").trim();
    return v ? v : undefined;
  }, [maxTagPlaceholder]);

  const antdShowSearch = useMemo(() => {
    if (typeof showSearch === "boolean") return showSearch;
    if (showSearch && typeof showSearch === "object") {
      return showSearch as unknown as React.ComponentProps<
        typeof AntCascader
      >["showSearch"];
    }
    return undefined;
  }, [showSearch]);

  return (
    <AntCascader
      style={{ width: "100%" }}
      options={
        options as unknown as React.ComponentProps<
          typeof AntCascader
        >["options"]
      }
      multiple={multiple}
      placeholder={placeholder}
      allowClear={allowClear}
      autoClearSearchValue={autoClearSearchValue}
      changeOnSelect={changeOnSelect}
      defaultOpen={defaultOpen}
      expandIcon={expandIcon}
      expandTrigger={expandTrigger}
      maxTagCount={multiple ? maxTagCount : undefined}
      maxTagPlaceholder={multiple ? maxTagPlaceholderNode : undefined}
      maxTagTextLength={multiple ? maxTagTextLength : undefined}
      open={open}
      placement={placement as unknown as "bottomLeft"}
      size={size}
      status={hasError ? "error" : status}
      variant={antdVariant}
      showCheckedStrategy={multiple ? antdShowCheckedStrategy : undefined}
      showSearch={antdShowSearch}
      suffixIcon={suffixIcon}
      disabled={disabled}
      value={normalizedValue as never}
      onChange={(next: unknown) => {
        const normalizedNext = normalizeValue(next, multiple);
        (onChange as unknown as (v: unknown) => void)?.(normalizedNext);
      }}
      onBlur={onBlur as unknown as () => void}
    />
  );
};

const Cascader = (props: CascaderProps) => {
  const { item, inConfig } = props;
  const cascaderProperty = item.options?.cascader;
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const {
    icons,
    didLoadIcons,
    loadingIcons,
    validateRules: validateRulesList,
    didLoadValidateRules,
    loadingValidateRules,
  } = useAppSelector((s) => s.componentConf);

  useEffect(() => {
    if (didLoadIcons) return;
    if (loadingIcons) return;
    dispatch(fetchIcons());
  }, [didLoadIcons, dispatch, loadingIcons]);

  useEffect(() => {
    if (didLoadValidateRules) return;
    if (loadingValidateRules) return;
    dispatch(fetchValidateRules());
  }, [didLoadValidateRules, dispatch, loadingValidateRules]);

  const formItemName = useMemo(() => {
    const raw = String(cascaderProperty?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [cascaderProperty?.varName]);

  const validateRuleById = useMemo(() => {
    const map = new Map<string, ValidateRuleItem>();
    (validateRulesList || []).forEach((r) => map.set(r.id, r));
    return map;
  }, [validateRulesList]);

  const formItemRules = useBlockFormRules({
    validateRuleIds: cascaderProperty?.validateRuleIds,
    validateRuleById,
  });

  const validateTrigger = useMemo(() => {
    const raw = cascaderProperty?.validateTrigger;
    if (!raw || raw.length === 0) return ["onChange"];
    const normalized = raw
      .map((t) => String(t || "").trim())
      .filter((t) => !!t);
    if (normalized.length === 0) return ["onChange"];
    const set = new Set(normalized);
    set.add("onChange");
    return Array.from(set);
  }, [cascaderProperty?.validateTrigger]);

  const options = useMemo(() => {
    return (cascaderProperty?.options || []).map((o) => o);
  }, [cascaderProperty?.options]);

  const formItemInitialValue = useMemo(() => {
    const d = cascaderProperty?.defaultValue;
    return normalizeValue(d, !!cascaderProperty?.multiple);
  }, [cascaderProperty?.defaultValue, cascaderProperty?.multiple]);

  const placeholder = useMemo(() => {
    const placeholderRaw = String(cascaderProperty?.placeholder ?? "").trim();
    return (
      placeholderRaw || i18n.text("common.select.placeohoder") || undefined
    );
  }, [cascaderProperty?.placeholder, i18n]);

  const expandIcon = useMemo(() => {
    const res = renderAffix(cascaderProperty?.expandIcon);
    if (!res) return undefined;
    if (typeof res === "string") return res;
    const hitByName = (icons || []).find((it) => it.name === res.iconName);
    if (hitByName) return renderIconItem(hitByName);
    const hitById = (icons || []).find((it) => it.id === res.iconName);
    if (hitById) return renderIconItem(hitById);
    if (iconTypeValues.includes(res.iconName)) {
      return <Icon type={res.iconName as IconType} size={14} />;
    }
    return undefined;
  }, [cascaderProperty?.expandIcon, icons]);

  const suffixIcon = useMemo(() => {
    const res = renderAffix(cascaderProperty?.suffixIcon);
    if (!res) return undefined;
    if (typeof res === "string") return res;
    const hitByName = (icons || []).find((it) => it.name === res.iconName);
    if (hitByName) return renderIconItem(hitByName);
    const hitById = (icons || []).find((it) => it.id === res.iconName);
    if (hitById) return renderIconItem(hitById);
    if (iconTypeValues.includes(res.iconName)) {
      return <Icon type={res.iconName as IconType} size={14} />;
    }
    return undefined;
  }, [cascaderProperty?.suffixIcon, icons]);

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockForm>
          <FatForm.Item
            name={formItemName}
            label={cascaderProperty?.formItemLabel}
            initialValue={formItemInitialValue}
            validateFirst={true}
            rules={formItemRules}
            validateTrigger={validateTrigger}
          >
            <CascaderRender
              options={options}
              multiple={!!cascaderProperty?.multiple}
              placeholder={placeholder}
              allowClear={cascaderProperty?.allowClear ?? true}
              autoClearSearchValue={cascaderProperty?.autoClearSearchValue}
              changeOnSelect={!!cascaderProperty?.changeOnSelect}
              defaultOpen={!!cascaderProperty?.defaultOpen}
              expandIcon={expandIcon}
              expandTrigger={cascaderProperty?.expandTrigger}
              maxTagCount={cascaderProperty?.maxTagCount}
              maxTagPlaceholder={cascaderProperty?.maxTagPlaceholder}
              maxTagTextLength={cascaderProperty?.maxTagTextLength}
              open={cascaderProperty?.open}
              placement={cascaderProperty?.placement}
              size={cascaderProperty?.size}
              status={cascaderProperty?.status}
              variant={cascaderProperty?.variant}
              showCheckedStrategy={cascaderProperty?.showCheckedStrategy}
              showSearch={cascaderProperty?.showSearch}
              suffixIcon={suffixIcon}
              disabled={!!cascaderProperty?.disabled}
            />
          </FatForm.Item>
        </BlockForm>
      </div>
    </BlockFrame>
  );
};

export default Cascader;
