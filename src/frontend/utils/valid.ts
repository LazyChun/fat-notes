// 表单校验规则工厂

import { RuleObject } from "antd/es/form";
import { isEmpty, isNil, isString, isNumber, isInteger } from "lodash";

type I18nFunc = (
  text: string,
  obj?: { [key: string]: string | number },
) => void;

type ThresholdMode = "lt" | "le" | "gt" | "ge";

const THRESHOLD_HINT_KEY: Record<ThresholdMode, string> = {
  lt: "validate.number.lessThan.wrong",
  le: "validate.number.lessThanEqual.wrong",
  gt: "validate.number.largerThan.wrong",
  ge: "validate.number.largerThanEqual.wrong",
};

const passesThreshold = (
  num: number,
  threshold: number,
  mode: ThresholdMode,
) => {
  switch (mode) {
    case "lt":
      return num < threshold;
    case "le":
      return num <= threshold;
    case "gt":
      return num > threshold;
    case "ge":
      return num >= threshold;
  }
};

/** 字符串形式的小数位是否超出精度限制 */
const withinPrecision = (raw: string, digits?: number) => {
  if (digits === undefined) {
    return true;
  }
  const dotIndex = raw.indexOf(".");
  if (dotIndex < 0) {
    return true;
  }
  return raw.length - dotIndex - 1 <= digits;
};

function checkNumber(theObj: string) {
  return /^\d+(\.\d+)?$/.test(theObj);
}

const url =
  (i18nText: I18nFunc, emptyError?: string) =>
  (_rule: RuleObject, url: string) => {
    if (emptyError && isEmpty(url)) {
      return Promise.reject(emptyError);
    }
    try {
      new URL(url);
      return Promise.resolve();
    } catch (err) {
      return Promise.reject(i18nText("validate.url.wrong"));
    }
  };

/** 数值区间校验的通用工厂 */
const compareWithThreshold =
  (
    i18nText: I18nFunc,
    bound: number | string,
    mode: ThresholdMode,
    required = false,
    precision?: number,
  ) =>
  (_rule: RuleObject, rawValue: string | number) => {
    const value = String(rawValue);
    if (!required && isEmpty(value)) {
      return Promise.resolve();
    }
    const hintText = i18nText(THRESHOLD_HINT_KEY[mode], { cValue: bound });
    const reject = () => Promise.reject(hintText);
    try {
      if (
        value.trim() === "" ||
        !isNumber(Number(value)) ||
        !passesThreshold(Number(value), Number(bound), mode) ||
        !withinPrecision(value, precision)
      ) {
        return reject();
      }
      return Promise.resolve();
    } catch (e) {
      return reject();
    }
  };

const number =
  (i18nText: I18nFunc, emptyMsg?: string) =>
  (_rule: RuleObject, value: string | number) => {
    if ((isNil(value) || (isString(value) && !value)) && emptyMsg) {
      return Promise.reject(emptyMsg);
    }
    if (isNumber(value)) {
      return Promise.resolve();
    }
    if (isString(value) && checkNumber(value)) {
      return Promise.resolve();
    }
    return Promise.reject(i18nText("validate.number.wrong"));
  };

const interger =
  (
    i18nText: I18nFunc,
    minValue: number | string = 0,
    maxValue: number | string = Number.MAX_SAFE_INTEGER,
    required = false,
  ) =>
  (_rule: RuleObject, oldValue: string | number) => {
    const value = String(oldValue);
    if (!required && isEmpty(value)) {
      return Promise.resolve();
    }
    const hintText = i18nText("validate.interger.range.wrong", {
      minValue,
      maxValue,
    });
    try {
      const num = Number(value);
      if (
        value.trim() === "" ||
        !isInteger(num) ||
        num > Number(maxValue) ||
        num < Number(minValue)
      ) {
        return Promise.reject(hintText);
      }
      return Promise.resolve();
    } catch (e) {
      return Promise.reject(hintText);
    }
  };

const precision =
  (i18nText: I18nFunc, precision: number, required = false) =>
  (_rule: RuleObject, oldValue: string | number) => {
    const value = String(oldValue);
    if (!required && isEmpty(value)) {
      return Promise.resolve();
    }
    if (!withinPrecision(value, precision)) {
      return Promise.reject(
        i18nText("validate.number.precision.wrong", { precision }),
      );
    }
    return Promise.resolve();
  };

const numberLessThan = (
  i18nText: I18nFunc,
  cValue: number | string,
  required = false,
  precision?: number,
) => compareWithThreshold(i18nText, cValue, "lt", required, precision);

const numberLessThanEqual = (
  i18nText: I18nFunc,
  cValue: number | string,
  required = false,
  precision?: number,
) => compareWithThreshold(i18nText, cValue, "le", required, precision);

const numberLargerThan = (
  i18nText: I18nFunc,
  cValue: number | string,
  required = false,
  precision?: number,
) => compareWithThreshold(i18nText, cValue, "gt", required, precision);

const numberLargerThanEqual = (
  i18nText: I18nFunc,
  cValue: number | string,
  required = false,
  precision?: number,
) => compareWithThreshold(i18nText, cValue, "ge", required, precision);

const empty = (_: RuleObject, value?: string) => {
  return Promise.resolve();
};

const isPort = (value: string) => {
  if (!/^[1-9]\d{0,4}$/.test(value)) {
    return false;
  }
  const num = Number(value);
  return isInteger(num) && num >= 1 && num <= 65535;
};

const port = (i18nText: I18nFunc) => (_: RuleObject, value: string) => {
  if (value && !isPort(value)) {
    return Promise.reject(i18nText("validate.port.wrong"));
  }
  return Promise.resolve();
};

const name = (i18nText: I18nFunc) => (_: RuleObject, value: string) => {
  const regex = /^[\u4e00-\u9fa5A-Za-z_]+$/;
  if (regex.test(value)) {
    return Promise.resolve();
  }
  return Promise.reject(i18nText("validate.string.name.wrong"));
};

const chinese = (i18nText: I18nFunc) => (_: RuleObject, value: string) => {
  const regex = /^[\u4e00-\u9fff]+$/;
  if (regex.test(value)) {
    return Promise.resolve();
  }
  return Promise.reject(i18nText("validate.string.chinese.wrong"));
};

const english = (i18nText: I18nFunc) => (_: RuleObject, value: string) => {
  const regex = /^[A-Za-z\s]+$/;
  if (regex.test(value)) {
    return Promise.resolve();
  }
  return Promise.reject(i18nText("validate.string.english.wrong"));
};

const repeat =
  (i18nText: I18nFunc, existedValues: string[], errorMsg?: string) =>
  (_: RuleObject, value: string) => {
    if (existedValues.includes(value)) {
      return Promise.reject(
        errorMsg || i18nText("validate.string.name.repeat"),
      );
    }
    return Promise.resolve();
  };

export default {
  url,
  number,
  interger,
  precision,
  port,
  empty,
  numberLessThan,
  numberLessThanEqual,
  numberLargerThan,
  numberLargerThanEqual,
  chinese,
  english,
  name,
  repeat,
};
