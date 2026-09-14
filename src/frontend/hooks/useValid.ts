/*
 * @Author: lazychun
 * @Date: 2026-09-15 01:53:28
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 01:53:28
 */
import { useI18n } from "hooks";
import { useMemo } from "react";
import { valid as validate } from "utils";

interface useValidProps {}

const useValid = (props?: useValidProps) => {
  const i18n = useI18n();
  const valid = useMemo(() => {
    const url = (emptyMsg?: string) => validate.url(i18n.text, emptyMsg);
    const number = (emptyMsg?: string) => validate.number(i18n.text, emptyMsg);
    const interger = (
      minValue: number | string = 0,
      maxValue: number | string = Number.MAX_SAFE_INTEGER,
      required = false,
    ) => validate.interger(i18n.text, minValue, maxValue, required);
    const precision = (precision: number, required = false) =>
      validate.precision(i18n.text, precision, required);
    const numberLessThan = (
      cValue: number | string,
      required = false,
      precision?: number,
    ) => validate.numberLessThan(i18n.text, cValue, required, precision);
    const numberLessThanEqual = (
      cValue: number | string,
      required = false,
      precision?: number,
    ) => validate.numberLessThanEqual(i18n.text, cValue, required, precision);

    const numberLargerThan = (
      cValue: number | string,
      required = false,
      precision?: number,
    ) => validate.numberLargerThan(i18n.text, cValue, required, precision);

    const numberLargerThanEqual = (
      cValue: number | string,
      required = false,
      precision?: number,
    ) => validate.numberLargerThanEqual(i18n.text, cValue, required, precision);

    const port = () => validate.port(i18n.text);
    const empty = () => validate.empty;

    const name = () => validate.name(i18n.text);

    const chinese = () => validate.chinese(i18n.text);

    const english = () => validate.english(i18n.text);

    const repeat = (exitedValues: string[], errorMsg?: string) =>
      validate.repeat(i18n.text, exitedValues, errorMsg);
    return {
      url,
      number,
      interger,
      precision,
      numberLargerThan,
      numberLargerThanEqual,
      numberLessThan,
      numberLessThanEqual,
      port,
      empty,
      name,
      chinese,
      english,
      repeat,
    };
  }, [i18n.locale]);

  return valid;
};

export default useValid;
