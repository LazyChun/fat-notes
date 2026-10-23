/*
 * @Author: lazychun
 * @Date: 2026-09-13 23:15:59
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-13 23:15:59
 */
const FILTER_VALUES_SPLIT = "$[^_^]$_FatLC";

const OPERATOR_TYPES = [
  {
    sign: "=",
    type: "equal",
  },
  {
    sign: "<>",
    type: "notEqual",
  },
  {
    sign: ">=",
    type: "largerThanEqual",
  },
  { sign: "<=", type: "lessThanEqual" },
  { sign: ">", type: "largerThan" },
  { sign: "<", type: "lessThan" },
  { sign: "⊇", type: "contain" },
  { sign: "⊈", type: "notContain" },
  { sign: "[ : ]", type: "between" },
];

const getSignByType = (operatorType: Filter.OperatorType) => {
  return OPERATOR_TYPES.find((item) => item.type === operatorType)?.sign || "";
};

// 过滤值分割符
const valuesSplit = () => {
  return FILTER_VALUES_SPLIT;
};

// 获取rangeNumber值
const getRangeNumbers = (value: string) => {
  const [min, max] = value?.split(FILTER_VALUES_SPLIT) || [];
  return [min, max];
};

// 获取默认的操作符
const getDefaultOperators = (dateType: Db.DataType) => {
  if (dateType === "number") {
    return [
      { type: "equal", inputType: "number" },
      { type: "largerThan", inputType: "number" },
      { type: "lessThan", inputType: "number" },
      { type: "contain", inputType: "number" },
      { type: "notContain", inputType: "number" },
      { type: "notEqual", inputType: "number" },
      { type: "largerThanEqual", inputType: "number" },
      { type: "lessThanEqual", inputType: "number" },
      { type: "between", inputType: "rangeNumber" },
    ];
  }
  if (dateType === "string") {
    return [
      { type: "equal", inputType: "text" },
      { type: "contain", inputType: "text" },
      { type: "notContain", inputType: "text" },
      { type: "notEqual", inputType: "text" },
    ];
  }
  if (dateType === "date") {
    return [
      { type: "equal", inputType: "date" },
      { type: "largerThan", inputType: "date" },
      { type: "lessThan", inputType: "date" },
      { type: "notEqual", inputType: "date" },
      { type: "largerThanEqual", inputType: "date" },
      { type: "lessThanEqual", inputType: "date" },
      { type: "between", inputType: "rangeDate" },
    ];
  }
  if (dateType === "boolean") {
    return [{ type: "equal", inputType: "selector" }];
  }
  if (dateType === "entity") {
    return [
      { type: "equal", inputType: "mulitSelector" },
      { type: "notEqual", inputType: "mulitSelector" },
    ];
  }
  if (dateType === "tags") {
    return [
      { type: "equal", inputType: "mulitSelector" },
      { type: "notEqual", inputType: "mulitSelector" },
    ];
  }
  return [];
};

const getFuncIdByOperator = (type: string) => {
  switch (type) {
    case "largerThan":
      return "__greater_than";
    case "lessThan":
      return "__less_than";
    case "largerThanEqual":
      return "__greater_or_equal";
    case "lessThanEqual":
      return "__less_or_equal";
    case "notEqual":
      return "__not_equal_to";
    default:
      return "_equal_to";
  }
};

const getOperatorTypes = () => OPERATOR_TYPES;

export default {
  getSignByType,
  valuesSplit,
  getRangeNumbers,
  getDefaultOperators,
  getFuncIdByOperator,
  getOperatorTypes,
};
