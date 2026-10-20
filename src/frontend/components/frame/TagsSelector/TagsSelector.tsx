import React, { useEffect, useMemo, useRef, useState } from "react";
import { Button, Divider, Select, Space, Tag, message } from "antd";
import type { CustomTagProps } from "@rc-component/select/lib/BaseSelect";
import { PlusOutlined } from "@ant-design/icons";
import { color } from "utils";
import { matchPinyin } from "@/utils/pinyinMatch";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  addSystemTag,
  fetchSystemDataConf,
  type SystemTagItem,
} from "reducers/settings/systemDataSlice";
import { HighLightText } from "components";

export interface TagsSelectorProps {
  value?: string[];
  onChange?: (tagIds: string[]) => void;
  placeholderTextId?: string;
  disabled?: boolean;
  allowClear?: boolean;
  style?: React.CSSProperties;
  className?: string;
  size?: "large" | "middle" | "small";
  maxTagCount?: number | "responsive";
}

const getErrorMessage = (err: unknown, fallback: string) => {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  return fallback;
};

export const renderColoredTag = (
  tagItem: { color?: string; name?: React.ReactNode },
  tagProps?: { closable?: boolean; onClose?: () => void; className?: string },
) => {
  const bgColor = tagItem.color?.trim() || "#1677ff";
  const isBgDark = !!color.isDarkColor(bgColor);
  const isBgTransparent = color.isTransparent(bgColor);
  const textColor = isBgTransparent
    ? undefined
    : isBgDark
      ? "#ffffff"
      : "rgba(0,0,0,0.88)";

  return (
    <Tag
      className={tagProps?.className}
      closable={tagProps?.closable}
      onClose={tagProps?.onClose}
      style={{
        backgroundColor: bgColor,
        borderColor: bgColor,
        color: textColor,
        marginInlineEnd: 0,
      }}
    >
      {tagItem.name}
    </Tag>
  );
};

const normalizeIds = (value?: string[]) => {
  return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
};

const TagsSelector: React.FC<TagsSelectorProps> = (props) => {
  const {
    value,
    onChange,
    placeholderTextId = "systemData.members.field.tags.placeholder",
    disabled,
    allowClear = true,
    style,
    className,
    size,
    maxTagCount,
  } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { tags, didLoad, loading } = useAppSelector((s) => s.systemData);

  const didTryFetchRef = useRef(false);
  const [searchValue, setSearchValue] = useState("");

  useEffect(() => {
    if (didLoad) return;
    if (loading) return;
    if (tags.length > 0) return;
    if (didTryFetchRef.current) return;
    didTryFetchRef.current = true;
    dispatch(fetchSystemDataConf());
  }, [didLoad, dispatch, loading, tags.length]);

  const tagsMap = useMemo(() => {
    const map = new Map<string, SystemTagItem>();
    tags.forEach((t) => map.set(t.id, t));
    return map;
  }, [tags]);

  const filteredOptions = useMemo(() => {
    const keyword = searchValue.trim();
    const list = keyword
      ? tags.filter((t) => matchPinyin(t.name || "", keyword))
      : tags;
    return list.map((t) => {
      const labelContent = keyword ? (
        <HighLightText
          highLightColor="unset"
          searchText={searchValue?.trim() || ""}
        >
          {t.name || ""}
        </HighLightText>
      ) : (
        t.name
      );

      return {
        value: t.id,
        label: renderColoredTag({ color: t.color, name: labelContent }),
        name: t.name,
      };
    });
  }, [searchValue, tags]);

  const ids = normalizeIds(value);

  const canCreateName = useMemo(() => {
    const name = searchValue.trim();
    if (!name) return null;
    const exists = tags.some((t) => (t.name || "").trim() === name);
    if (exists) return null;
    return name;
  }, [searchValue, tags]);

  const handleCreate = async () => {
    const name = canCreateName;
    if (!name) return;
    try {
      const created = await dispatch(
        addSystemTag({ name, color: "" }),
      ).unwrap();
      const next = Array.from(new Set([...ids, created.id]));
      onChange?.(next);
      setSearchValue("");
      message.success(i18n.text("systemData.add.success"));
    } catch (e) {
      message.error(getErrorMessage(e, i18n.text("common.error.unknown")));
    }
  };

  return (
    <Select
      mode="multiple"
      value={ids}
      disabled={disabled}
      allowClear={allowClear}
      showSearch={true}
      filterOption={false}
      style={{ width: "100%", ...style }}
      className={className}
      size={size}
      maxTagCount={maxTagCount}
      onSearch={(v) => setSearchValue(v)}
      searchValue={searchValue}
      onSelect={() => setSearchValue("")}
      onChange={(v) => {
        const next = Array.isArray(v) ? v.map((id) => String(id)) : [];
        onChange?.(next);
      }}
      placeholder={i18n.text(placeholderTextId)}
      options={filteredOptions}
      getPopupContainer={() => document.body}
      popupRender={(menu) => {
        return (
          <div>
            {menu}
            {canCreateName && (
              <>
                <Divider style={{ margin: "8px 0" }} />
                <div style={{ padding: "0 8px 8px" }}>
                  <Button
                    type="text"
                    icon={<PlusOutlined />}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handleCreate}
                    style={{ width: "100%", justifyContent: "flex-start" }}
                  >
                    <Space size={6}>
                      <span>{i18n.text("common.btn.new")}</span>
                      <span>{canCreateName}</span>
                    </Space>
                  </Button>
                </div>
              </>
            )}
          </div>
        );
      }}
      tagRender={(tagProps: CustomTagProps) => {
        const id = String(tagProps.value || "");
        const tag = tagsMap.get(id);
        const closable =
          typeof tagProps.closable === "boolean" ? tagProps.closable : true;
        const onClose =
          typeof tagProps.onClose === "function"
            ? (tagProps.onClose as () => void)
            : undefined;
        return (
          <span
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            style={{ display: "inline-flex" }}
          >
            {tag ? (
              renderColoredTag(tag, { closable, onClose })
            ) : (
              <Tag closable={closable} onClose={onClose}>
                {tagProps.label}
              </Tag>
            )}
          </span>
        );
      }}
    />
  );
};

export default TagsSelector;
