import React, { useEffect, useMemo, useRef, useState } from "react";
import { Button, Select, message } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import styles from "./I18nTextSelector.less";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  addSystemI18nText,
  fetchSystemDataConf,
  type SystemI18nTextItem,
} from "reducers/settings/systemDataSlice";
import SystemI18nTextModal from "@/components/frame/SettingsPage/componets/SystemI18nTextsSettings/components/SystemI18nTextModal/SystemI18nTextModal";

export interface I18nTextSelectorProps {
  value?: string;
  onChange?: (key?: string) => void;
  placeholderTextId?: string;
  disabled?: boolean;
  allowClear?: boolean;
  style?: React.CSSProperties;
  className?: string;
}

const toI18nKey = (item: Pick<SystemI18nTextItem, "prefix" | "id">) => {
  return `${String(item.prefix || "").trim()}.${String(item.id || "").trim()}`;
};

const getOptionText = (item: SystemI18nTextItem, locale: string) => {
  const isEn = String(locale || "").toLowerCase() === "en_us";
  const primary = isEn ? item.text?.en_US : item.text?.zh_CN;
  const fallback = isEn ? item.text?.zh_CN : item.text?.en_US;
  return String(primary || fallback || "").trim();
};

const getErrorMessage = (err: unknown, fallback: string) => {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  return fallback;
};

const I18nTextSelector: React.FC<I18nTextSelectorProps> = (props) => {
  const {
    value,
    onChange,
    placeholderTextId = "common.select.placeohoder",
    disabled,
    allowClear = true,
    style,
    className,
  } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { i18nTexts, didLoad, loading } = useAppSelector((s) => s.systemData);
  const didTryFetchRef = useRef(false);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    if (didLoad) return;
    if (loading) return;
    if (didTryFetchRef.current) return;
    didTryFetchRef.current = true;
    dispatch(fetchSystemDataConf());
  }, [didLoad, dispatch, loading]);

  const options = useMemo(() => {
    return (i18nTexts || [])
      .filter(
        (item) =>
          String(item.prefix || "").trim() && String(item.id || "").trim(),
      )
      .map((item) => {
        const key = toI18nKey(item);
        const optionText = getOptionText(item, i18n.locale) || i18n.text(key);
        return {
          value: key,
          label: (
            <div className={styles.option}>
              <div className={styles.optionText}>{optionText}</div>
              <div className={styles.optionKey}>{key}</div>
            </div>
          ),
        };
      });
  }, [i18n, i18n.locale, i18nTexts]);

  return (
    <>
      <Select
        showSearch={true}
        allowClear={allowClear}
        disabled={disabled}
        className={className}
        style={{ width: "100%", ...style }}
        value={value || undefined}
        options={options}
        optionFilterProp="value"
        placeholder={i18n.text(placeholderTextId)}
        getPopupContainer={() => document.body}
        onChange={(next) => {
          const key = typeof next === "string" ? next : undefined;
          onChange?.(key);
        }}
        dropdownRender={(menu) => {
          return (
            <div>
              {menu}
              <div className={styles.createBox}>
                <Button
                  type="text"
                  icon={<PlusOutlined />}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setCreateOpen(true)}
                  style={{ width: "100%", justifyContent: "flex-start" }}
                >
                  {i18n.text("common.btn.new")}
                </Button>
              </div>
            </div>
          );
        }}
      />

      <SystemI18nTextModal
        open={createOpen}
        item={null}
        onCancel={() => setCreateOpen(false)}
        onSubmit={async (item) => {
          try {
            const created = await dispatch(
              addSystemI18nText({
                prefix: item.prefix,
                text: item.text,
                tags: item.tags || [],
              }),
            ).unwrap();
            const key = toI18nKey(created);
            onChange?.(key);
            setCreateOpen(false);
            message.success(i18n.text("systemData.add.success"));
          } catch (e) {
            message.error(
              getErrorMessage(e, i18n.text("common.error.unknown")),
            );
          }
        }}
      />
    </>
  );
};

export default I18nTextSelector;
