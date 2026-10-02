// 国际化 hook
// 包装 react-intl：提供文案翻译、后端国际化字段读取与语言标识。
// 同时把当前语言包挂到 window.i18n，供非组件环境（worker、工具函数）使用。

import { useEffect, useMemo } from "react";
import { useIntl } from "react-intl";
import { get } from "lodash";

/** Locale → backend i18n field suffix */
const LOCALE_FIELD_SUFFIX: Record<string, string> = {
  "zh-CN": "Cn",
  "en-US": "En",
};

const brokenI18n = (): I18nFn => ({
  text: () => "i18n error",
  field: () => "i18n error",
  locale: "",
});

const useI18n = (): I18nFn => {
  try {
    const intl = useIntl();

    const translator = useMemo<I18nFn["text"]>(
      () => (id, values) => {
        const messageId = id || "common.i18n.error";
        // 插件 title 等已是本地化明文，语言包中无对应 key：直接返回，避免 MISSING_TRANSLATION 刷屏
        if (
          !intl.messages ||
          !Object.prototype.hasOwnProperty.call(intl.messages, messageId)
        ) {
          return messageId;
        }
        return intl.formatMessage({ id: messageId }, values);
      },
      [intl],
    );

    const fieldReader = useMemo<I18nFn["field"]>(
      () => (record, fieldName) => {
        const suffix = LOCALE_FIELD_SUFFIX[intl.locale];
        if (!suffix) {
          return "";
        }
        const fieldValue = get(record, `${fieldName}${suffix}`);
        return fieldValue === undefined || fieldValue === null
          ? ""
          : String(fieldValue);
      },
      [intl],
    );

    const api = useMemo<I18nFn>(
      () => ({
        text: translator,
        field: fieldReader,
        locale: intl.locale.replace("-", "_"),
      }),
      [translator, fieldReader, intl.locale],
    );

    // 渲染完成后同步到全局，避免渲染过程中触发订阅者
    useEffect(() => {
      window.i18n = api;
    }, [api]);

    return api;
  } catch (e) {
    console.log("i18n error");
    return window.i18n || brokenI18n();
  }
};

export default useI18n;
