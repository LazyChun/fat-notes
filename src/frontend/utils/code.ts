/*
 * @Author: lazychun
 * @Date: 2026-09-14 21:33:26
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 21:33:26
 */
import { basic } from "utils";

// 支持的数据类型（排除file相关类型）
const SUPPORTED_DATA_TYPES: LogicFlow.FlowVarDataType[] = [
  { type: "string", name: "String", shortName: "str" },
  { type: "number", name: "Number", shortName: "num" },
  { type: "boolean", name: "Boolean", shortName: "bool" },
  { type: "time", name: "Time", shortName: "🕗︎" },
  { type: "object", name: "Object", shortName: "obj" },
  { type: "arrString", name: "String", shortName: "[str]" },
  { type: "arrNumber", name: "Number", shortName: "[num]" },
  { type: "arrBoolean", name: "Boolean", shortName: "[bool]" },
  { type: "arrTime", name: "Time", shortName: "[🕗︎]" },
  { type: "arrObject", name: "Object", shortName: "[{}]" },
];

// 根据值推断数据类型
const inferDataType = (value: unknown): string => {
  if (value === null || value === undefined) {
    return "string";
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return "arrString";
    }
    const firstItem = value[0];
    const itemType = typeof firstItem;
    if (itemType === "string") return "arrString";
    if (itemType === "number") return "arrNumber";
    if (itemType === "boolean") return "arrBoolean";
    if (itemType === "object" && firstItem !== null) return "arrObject";
    return "arrString";
  }

  const valueType = typeof value;
  if (valueType === "string") return "string";
  if (valueType === "number") return "number";
  if (valueType === "boolean") return "boolean";
  if (valueType === "object") return "object";

  return "string";
};

// 提取平衡的大括号内容
const extractBalancedBraces = (code: string, startIndex: number): string => {
  let depth = 0;
  let inString = false;
  let stringChar = "";
  let result = "";

  for (let i = startIndex; i < code.length; i++) {
    const char = code[i];
    const prevChar = i > 0 ? code[i - 1] : "";

    // 处理字符串
    if ((char === '"' || char === "'") && prevChar !== "\\") {
      if (!inString) {
        inString = true;
        stringChar = char;
      } else if (char === stringChar) {
        inString = false;
      }
    }

    if (!inString) {
      if (char === "{") {
        depth++;
      } else if (char === "}") {
        depth--;
        if (depth === 0) {
          result += char;
          break;
        }
      }
    }

    result += char;
  }

  return result;
};

// 将值转换为JSON兼容格式
const convertValueToJson = (value: string): string => {
  value = value.trim();

  // 已经是JSON字符串
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    // 将单引号转换为双引号
    if (value.startsWith("'")) {
      return '"' + value.slice(1, -1) + '"';
    }
    return value;
  }

  // 数字
  if (/^-?\d+(\.\d+)?$/.test(value)) {
    return value;
  }

  // 布尔值
  if (value === "true" || value === "false") {
    return value;
  }

  // null
  if (value === "null") {
    return value;
  }

  // 数组
  if (value.startsWith("[") && value.endsWith("]")) {
    return convertArrayToJson(value);
  }

  // 对象
  if (value.startsWith("{") && value.endsWith("}")) {
    return convertObjectToJson(value);
  }

  // 其他情况（表达式、变量等），转换为占位符字符串
  return '"placeholder"';
};

// 将数组转换为JSON格式
const convertArrayToJson = (arrStr: string): string => {
  // 移除方括号
  const content = arrStr.slice(1, -1).trim();
  if (!content) {
    return "[]";
  }

  // 分割数组元素（考虑嵌套结构）
  const elements: string[] = [];
  let current = "";
  let depth = 0;
  let inString = false;
  let stringChar = "";

  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    const prevChar = i > 0 ? content[i - 1] : "";

    if ((char === '"' || char === "'") && prevChar !== "\\") {
      if (!inString) {
        inString = true;
        stringChar = char;
      } else if (char === stringChar) {
        inString = false;
      }
    }

    if (!inString) {
      if (char === "{" || char === "[") {
        depth++;
      } else if (char === "}" || char === "]") {
        depth--;
      } else if (char === "," && depth === 0) {
        elements.push(current.trim());
        current = "";
        continue;
      }
    }

    current += char;
  }

  if (current.trim()) {
    elements.push(current.trim());
  }

  const jsonElements = elements.map((el) => convertValueToJson(el));
  return "[" + jsonElements.join(", ") + "]";
};

// 将对象转换为JSON格式
const convertObjectToJson = (objStr: string): string => {
  // 移除大括号
  const content = objStr.slice(1, -1).trim();
  if (!content) {
    return "{}";
  }

  // 分割键值对（考虑嵌套结构）
  const pairs: string[] = [];
  let current = "";
  let depth = 0;
  let inString = false;
  let stringChar = "";

  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    const prevChar = i > 0 ? content[i - 1] : "";

    if ((char === '"' || char === "'") && prevChar !== "\\") {
      if (!inString) {
        inString = true;
        stringChar = char;
      } else if (char === stringChar) {
        inString = false;
      }
    }

    if (!inString) {
      if (char === "{" || char === "[") {
        depth++;
      } else if (char === "}" || char === "]") {
        depth--;
      } else if (char === "," && depth === 0) {
        pairs.push(current.trim());
        current = "";
        continue;
      }
    }

    current += char;
  }

  if (current.trim()) {
    pairs.push(current.trim());
  }

  const jsonPairs = pairs.map((pair) => {
    // 找到第一个冒号（不在字符串内）
    let colonIndex = -1;
    let inStr = false;
    let strChar = "";

    for (let i = 0; i < pair.length; i++) {
      const char = pair[i];
      const prevChar = i > 0 ? pair[i - 1] : "";

      if ((char === '"' || char === "'") && prevChar !== "\\") {
        if (!inStr) {
          inStr = true;
          strChar = char;
        } else if (char === strChar) {
          inStr = false;
        }
      }

      if (!inStr && char === ":") {
        colonIndex = i;
        break;
      }
    }

    if (colonIndex === -1) {
      return '"unknown": "placeholder"';
    }

    let key = pair.slice(0, colonIndex).trim();
    const value = pair.slice(colonIndex + 1).trim();

    // 给键加引号
    if (
      !key.startsWith('"') &&
      !key.startsWith("'") &&
      !key.endsWith('"') &&
      !key.endsWith("'")
    ) {
      key = '"' + key + '"';
    } else if (key.startsWith("'")) {
      key = '"' + key.slice(1, -1) + '"';
    }

    return key + ": " + convertValueToJson(value);
  });

  return "{" + jsonPairs.join(", ") + "}";
};

// 从JavaScript代码中提取ret对象
const extractRetFromJavaScript = (code: string): object | null => {
  try {
    // 移除单行注释
    code = code.replace(/\/\/.*$/gm, "");
    // 移除多行注释
    code = code.replace(/\/\*[\s\S]*?\*\//g, "");

    // 查找 ret = { 的位置
    const retMatch = code.match(/(?:const|let|var)\s+ret\s*=\s*\{/);
    if (!retMatch || retMatch.index === undefined) {
      return null;
    }

    const startIndex = code.indexOf("{", retMatch.index);
    if (startIndex === -1) {
      return null;
    }

    const objStr = extractBalancedBraces(code, startIndex);
    if (!objStr) {
      return null;
    }

    const jsonStr = convertObjectToJson(objStr);
    return JSON.parse(jsonStr);
  } catch (e) {
    console.warn("Failed to parse JavaScript ret object:", e);
  }
  return null;
};

// 从Python代码中提取ret对象
const extractRetFromPython = (code: string): object | null => {
  try {
    // 移除Python注释
    code = code.replace(/#.*$/gm, "");

    // 查找 ret = { 或 ret: Output = { 的位置
    const retMatch = code.match(/ret(?::\s*Output)?\s*=\s*\{/);
    if (!retMatch || retMatch.index === undefined) {
      return null;
    }

    const startIndex = code.indexOf("{", retMatch.index);
    if (startIndex === -1) {
      return null;
    }

    const objStr = extractBalancedBraces(code, startIndex);
    if (!objStr) {
      return null;
    }

    const jsonStr = convertObjectToJson(objStr);
    return JSON.parse(jsonStr);
  } catch (e) {
    console.warn("Failed to parse Python ret object:", e);
  }
  return null;
};

const getOutParamKey = (param: LogicFlow.OutParam): string => {
  return param.fieldKey || param.name || "";
};

const buildOutParamLogicalPath = (
  param: LogicFlow.OutParam,
  idToParam: Map<string, LogicFlow.OutParam>,
  cache: Map<string, string>,
  visiting: Set<string>,
): string => {
  const cached = cache.get(param.id);
  if (cached) {
    return cached;
  }

  const key = getOutParamKey(param);
  if (!key) {
    cache.set(param.id, param.id);
    return param.id;
  }

  if (!param.parentId) {
    cache.set(param.id, key);
    return key;
  }

  if (visiting.has(param.id)) {
    cache.set(param.id, key);
    return key;
  }

  const parent = idToParam.get(param.parentId);
  if (!parent) {
    cache.set(param.id, key);
    return key;
  }

  visiting.add(param.id);
  const parentPath = buildOutParamLogicalPath(
    parent,
    idToParam,
    cache,
    visiting,
  );
  visiting.delete(param.id);

  const full = parentPath ? `${parentPath}.${key}` : key;
  cache.set(param.id, full);
  return full;
};

const buildExistingOutParamsIndex = (
  existingOutParams: LogicFlow.OutParams,
): Map<string, LogicFlow.OutParam> => {
  const idToParam = new Map<string, LogicFlow.OutParam>();
  existingOutParams.forEach((p) => idToParam.set(p.id, p));

  const cache = new Map<string, string>();
  const visiting = new Set<string>();
  const index = new Map<string, LogicFlow.OutParam>();

  existingOutParams.forEach((p) => {
    const key = getOutParamKey(p);
    if (!key) {
      return;
    }
    const logicalPath = buildOutParamLogicalPath(p, idToParam, cache, visiting);
    if (!index.has(logicalPath)) {
      index.set(logicalPath, p);
    }
  });

  return index;
};

const generateOutParamsStable = (
  obj: object,
  existingIndex: Map<string, LogicFlow.OutParam>,
  parentLogicalPath = "",
  parentPath: string[] = [],
  parentId?: string,
): LogicFlow.OutParams => {
  const outParams: LogicFlow.OutParams = [];

  for (const [key, value] of Object.entries(obj)) {
    const logicalPath = parentLogicalPath ? `${parentLogicalPath}.${key}` : key;
    const existing = existingIndex.get(logicalPath);

    const paramId = existing?.id || basic.uuid();
    const currentPath = [...parentPath, paramId];
    const dataType = inferDataType(value);

    const param: LogicFlow.OutParam = {
      id: paramId,
      name: key,
      fieldKey: key,
      dataType,
      path: currentPath,
    };

    if (parentId) {
      param.parentId = parentId;
    }

    if (existing?.mockData) {
      param.mockData = existing.mockData;
    } else if (
      dataType === "object" &&
      value !== null &&
      typeof value === "object"
    ) {
      param.mockData = JSON.stringify(value, null, 2);
    }

    outParams.push(param);

    if (dataType === "object" && value !== null && typeof value === "object") {
      const childParams = generateOutParamsStable(
        value as object,
        existingIndex,
        logicalPath,
        currentPath,
        paramId,
      );
      outParams.push(...childParams);
    }
  }

  return outParams;
};

// 递归生成OutParams
const generateOutParams = (
  obj: object,
  parentPath: string[] = [],
  parentId?: string,
): LogicFlow.OutParams => {
  const outParams: LogicFlow.OutParams = [];

  for (const [key, value] of Object.entries(obj)) {
    const paramId = basic.uuid();
    const currentPath = [...parentPath, paramId];
    const dataType = inferDataType(value);

    const param: LogicFlow.OutParam = {
      id: paramId,
      name: key,
      fieldKey: key,
      dataType: dataType,
      path: currentPath,
    };

    if (parentId) {
      param.parentId = parentId;
    }

    // 当dataType为object时，设置mockData为当前key对应值的json表现式
    if (dataType === "object" && value !== null && typeof value === "object") {
      param.mockData = JSON.stringify(value, null, 2);
      outParams.push(param);

      // 递归处理子对象
      const childParams = generateOutParams(
        value as object,
        currentPath,
        paramId,
      );
      outParams.push(...childParams);
    } else {
      outParams.push(param);
    }
  }

  return outParams;
};

// 根据代码解析输出参数
const parseCodeOutParams = (
  code: string,
  codeType: string,
  existingOutParams?: LogicFlow.OutParams,
): LogicFlow.OutParams => {
  if (!code) {
    return [];
  }

  let retObj: object | null = null;

  if (codeType === "javascript") {
    retObj = extractRetFromJavaScript(code);
  } else if (codeType === "python") {
    retObj = extractRetFromPython(code);
  }

  if (!retObj) {
    return [];
  }

  if (existingOutParams && existingOutParams.length > 0) {
    const existingIndex = buildExistingOutParamsIndex(existingOutParams);
    return generateOutParamsStable(retObj, existingIndex);
  }

  return generateOutParams(retObj);
};

export default {
  parseCodeOutParams,
  inferDataType,
  SUPPORTED_DATA_TYPES,
};
