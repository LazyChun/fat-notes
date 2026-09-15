import React, { useMemo } from "react";
import { Cron } from "react-js-cron";
import "react-js-cron/dist/styles.css";
import { useI18n } from "hooks";
import { Input } from "antd";
import { When } from "react-if";
import styles from "./CronSelector.less";
import { ZH_CN } from "./locale";
import classNames from "classnames";

interface CronSelectorProps {
  value?: string;
  onChange: (v: string) => void;
  showTextInput?: boolean;
  inputPostion?: "left" | "right" | "top" | string;
  allowClear?: boolean;
  clearButton?: boolean;
}

// 表达式选择器
const CronSelector = (props: CronSelectorProps) => {
  const {
    value,
    onChange,
    showTextInput,
    inputPostion = "left",
    allowClear,
    clearButton,
  } = props;
  const i18n = useI18n();
  const locale = useMemo(() => {
    if (i18n.locale === "zh_CN") {
      return ZH_CN;
    }
    return undefined;
  }, [i18n.locale]);
  return (
    <div
      className={classNames(styles.selectWrap, {
        [styles.top]: inputPostion === "top",
      })}
    >
      <When condition={showTextInput && inputPostion === "top"}>
        <Input
          className={styles.textInput}
          value={value}
          style={{ minWidth: 80 }}
          onChange={(e) => onChange(e.target.value)}
          placeholder={i18n.text("common.cron.textInput.placeholder")}
        />
      </When>
      <div style={{ display: "flex", alignItems: "center" }}>
        <When condition={showTextInput && inputPostion === "left"}>
          <Input
            className={styles.textInput}
            value={value}
            style={{ minWidth: 80, maxWidth: 140 }}
            onChange={(e) => onChange(e.target.value)}
            placeholder={i18n.text("common.cron.textInput.placeholder")}
          />
        </When>
        <Cron
          className={classNames(styles.cron, {
            [styles.top]: inputPostion === "top",
          })}
          locale={locale}
          value={value}
          allowClear={allowClear}
          setValue={onChange}
          clearButton={clearButton}
        />
        <When condition={showTextInput && inputPostion === "right"}>
          <Input
            className={styles.textInput}
            value={value}
            style={{ minWidth: 80, maxWidth: 140 }}
            onChange={(e) => onChange(e.target.value)}
            placeholder={i18n.text("common.cron.textInput.placeholder")}
          />
        </When>
      </div>
    </div>
  );
};

export default CronSelector;
