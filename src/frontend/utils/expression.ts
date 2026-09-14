/*
 * @Author: lazychun
 * @Date: 2026-09-14 21:41:44
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 21:41:44
 */
import { parse } from "mathjs";
import { uniq, sortBy, get } from "lodash";

// 获取表达式变量列表
const getExpressionVars = (expression: string) => {
  const variables: string[] = [];

  const collectFromOneExpression = (exprText: string) => {
    const trimmed = exprText.trim();
    if (!trimmed) return;
    try {
      const expr = parse(trimmed);
      expr.traverse(function (currentNode) {
        if (currentNode.type === "SymbolNode") {
          variables.push(get(currentNode, "name"));
        }
      });
    } catch (e) {
      return;
    }
  };

  const splitByEquationEqualSign = (text: string) => {
    const equalIndexes: number[] = [];
    for (let i = 0; i < text.length; i++) {
      if (text[i] !== "=") continue;
      const prev = i > 0 ? text[i - 1] : "";
      const next = i < text.length - 1 ? text[i + 1] : "";
      if (prev === "=" || next === "=") continue;
      if (prev === "!" || prev === "<" || prev === ">") continue;
      equalIndexes.push(i);
    }

    if (equalIndexes.length === 0) return [text];

    const parts: string[] = [];
    let last = 0;
    for (const idx of equalIndexes) {
      parts.push(text.slice(last, idx));
      last = idx + 1;
    }
    parts.push(text.slice(last));
    return parts;
  };

  const parts = splitByEquationEqualSign(expression || "");
  parts.forEach(collectFromOneExpression);
  return sortBy(uniq(variables), (v) => v?.length || 0);
};

export default { getExpressionVars };
