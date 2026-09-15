import React, { useEffect, useMemo, useState } from "react";
import { AutoComplete, Input, Space } from "antd";
import * as AntIcons from "@ant-design/icons";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchIcons,
  type IconItem,
} from "reducers/settings/componentConfSlice";
import Icon from "../../icons/Icon";
import { IconType } from "enums";

const ICON_PREFIX = "[icon]";
const iconTypeValues = Object.values(IconType) as string[];

const antIconMap = AntIcons as unknown as Record<
  string,
  React.ComponentType<{ style?: React.CSSProperties }>
>;

interface IconSelectorProps {
  value?: string;
  placeholder?: string;
  allowClear?: boolean;
  onlyCustom?: boolean;
  onChange: (value: string | undefined) => void;
}

const renderIconItem = (item: IconItem) => {
  if (item.icon) {
    return (
      <span
        style={{
          display: "inline-flex",
          width: 18,
          height: 18,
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
    if (!C) return null;
    return <C style={{ fontSize: 16 }} />;
  }
  return null;
};

const parseIconName = (raw?: string) => {
  const v = String(raw || "").trim();
  if (!v) return null;
  if (!v.startsWith(ICON_PREFIX)) return null;
  const iconName = v.slice(ICON_PREFIX.length).trim();
  return iconName ? iconName : null;
};

const IconSelector = (props: IconSelectorProps) => {
  const {
    value,
    placeholder,
    allowClear = true,
    onlyCustom = false,
    onChange,
  } = props;
  const dispatch = useAppDispatch();
  const { icons, didLoadIcons, loadingIcons } = useAppSelector(
    (s) => s.componentConf,
  );

  const [searchValue, setSearchValue] = useState("");

  useEffect(() => {
    if (didLoadIcons) return;
    if (loadingIcons) return;
    dispatch(fetchIcons());
  }, [didLoadIcons, dispatch, loadingIcons]);

  const options = useMemo(() => {
    const keyword = searchValue.trim().toLowerCase();
    const normalizedKeyword = keyword.startsWith(ICON_PREFIX)
      ? keyword.slice(ICON_PREFIX.length).trim()
      : keyword;

    return (icons || [])
      .filter((it) => {
        if (!onlyCustom) return true;
        return it.iconType === "custom";
      })
      .filter((it) => {
        if (!normalizedKeyword) return true;
        const name = String(it.name || "").toLowerCase();
        const desc = String(it.description || "").toLowerCase();
        const id = String(it.id || "").toLowerCase();
        return (
          name.includes(normalizedKeyword) ||
          desc.includes(normalizedKeyword) ||
          id.includes(normalizedKeyword)
        );
      })
      .slice(0, 200)
      .map((it) => {
        return {
          value: onlyCustom ? it.name : `${ICON_PREFIX}${it.name}`,
          label: (
            <Space size={8}>
              {renderIconItem(it)}
              <span style={{ fontFamily: "monospace" }}>{it.name}</span>
            </Space>
          ),
        };
      });
  }, [icons, onlyCustom, searchValue]);

  const currentIconName = parseIconName(value);
  const currentIcon = useMemo(() => {
    if (!currentIconName) return null;
    const hitByName = (icons || []).find((it) => it.name === currentIconName);
    if (hitByName) return renderIconItem(hitByName);
    const hitById = (icons || []).find((it) => it.id === currentIconName);
    if (hitById) return renderIconItem(hitById);
    if (iconTypeValues.includes(currentIconName)) {
      return <Icon type={currentIconName as IconType} size={16} />;
    }
    return null;
  }, [currentIconName, icons]);

  const displayValue = useMemo(() => {
    if (!onlyCustom) return value || "";
    return currentIconName || "";
  }, [currentIconName, onlyCustom, value]);

  return (
    <Space.Compact style={{ width: "100%" }}>
      <AutoComplete
        value={displayValue}
        options={options}
        onSearch={(v) => {
          if (onlyCustom) return;
          setSearchValue(v);
        }}
        onChange={(v) => {
          if (onlyCustom) {
            if (!v) onChange(undefined);
            return;
          }
          onChange(v ? v : undefined);
        }}
        onSelect={(v) => {
          if (onlyCustom) {
            onChange(v ? `${ICON_PREFIX}${v}` : undefined);
            return;
          }
          onChange(v ? v : undefined);
        }}
        style={{ width: "100%" }}
      >
        <Input
          allowClear={allowClear}
          placeholder={placeholder}
          suffix={currentIcon}
          readOnly={onlyCustom}
          onKeyDown={(e) => {
            if (!onlyCustom) return;
            e.preventDefault();
          }}
        />
      </AutoComplete>
    </Space.Compact>
  );
};

export default IconSelector;
