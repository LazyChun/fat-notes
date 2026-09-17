import React from "react";
import { Radio, RadioChangeEvent } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { changeLanguage } from "reducers/settings/settingsSlice";
import styles from "./LanguageSettings.less";

// 语言选项：label 使用各自语言的名称，切换后保持可读
const LANGUAGE_OPTIONS = [
  { label: "简体中文", value: "zh_CN" },
  { label: "English", value: "en_US" },
];

const LanguageSettings: React.FC = () => {
  const dispatch = useAppDispatch();
  const locale = useAppSelector((s) => s.settings.locale || "zh_CN");
  const i18n = useI18n();

  const onChange = (e: RadioChangeEvent) => {
    dispatch(changeLanguage(e.target.value));
  };

  return (
    <div className={styles.container}>
      <div className={styles.section}>
        <div className={styles.title}>
          {i18n.text("settings.basic.language.title")}
        </div>
        <Radio.Group
          options={LANGUAGE_OPTIONS}
          value={locale}
          onChange={onChange}
          optionType="button"
          buttonStyle="solid"
        />
        <div className={styles.desc}>
          {i18n.text("settings.basic.language.desc")}
        </div>
      </div>
    </div>
  );
};

export default LanguageSettings;
