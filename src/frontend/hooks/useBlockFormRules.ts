/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:44:08
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 02:44:08
 */
import { useMemo } from "react";
import type { RuleObject } from "antd/es/form";
import type { ValidateRuleItem } from "reducers/settings/componentConfSlice";

interface UseWidgetFormRulesProps {
  validateRuleIds?: string[];
  validateRuleById: Map<string, ValidateRuleItem>;
}

const useWidgetFormRules = (props: UseWidgetFormRulesProps) => {
  const { validateRuleIds, validateRuleById } = props;

  const rules = useMemo(() => {
    const ids = validateRuleIds || [];
    if (!ids.length) return undefined;

    const compiledItems = ids
      .map((id) => validateRuleById.get(id))
      .filter((it): it is ValidateRuleItem => !!it);

    if (!compiledItems.length) return undefined;

    return compiledItems
      .map((ruleItem) => {
        const validateFnStr = String(ruleItem.validateFn || "").trim();
        if (!validateFnStr) return undefined;

        const errorMsg =
          String(ruleItem.errorMessage || "").trim() || undefined;

        const compiled = (() => {
          try {
            const expr = validateFnStr.trim().replace(/;+$/, "");
            return new Function(`return (${expr});`)() as (
              rule: RuleObject,
              value: unknown,
              errorMsg?: string,
            ) => unknown;
          } catch (e1) {
            try {
              return new Function(
                "rule",
                "value",
                "errorMsg",
                validateFnStr,
              ) as (
                rule: RuleObject,
                value: unknown,
                errorMsg?: string,
              ) => unknown;
            } catch (e2) {
              console.error("validateFn compile error:", e1, e2);
              return null;
            }
          }
        })();

        if (!compiled) {
          return {
            validator: async () =>
              Promise.reject(errorMsg || "校验函数解析失败"),
          } satisfies RuleObject;
        }

        return {
          validator: async (rule: RuleObject, value: unknown) => {
            try {
              const ret = compiled(rule, value, errorMsg);
              await Promise.resolve(ret);
              return Promise.resolve();
            } catch (e) {
              const msg =
                (typeof e === "string" && e.trim() ? e : undefined) ||
                (e instanceof Error ? e.message : undefined) ||
                errorMsg ||
                "valid error";
              return Promise.reject(msg);
            }
          },
        } satisfies RuleObject;
      })
      .filter((it): it is NonNullable<typeof it> => !!it);
  }, [JSON.stringify(validateRuleIds), validateRuleById]);

  return rules;
};

export default useWidgetFormRules;
