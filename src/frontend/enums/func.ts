/*
 * @Author: lazychun
 * @Date: 2026-09-14 11:05:39
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 11:05:39
 */
export enum FuncId {
  Abs = "abs",
  Absent = "absent",
  AbsentOverTime = "absent_over_time",
  Acos = "acos",
  Acosh = "acosh",
  Asin = "asin",
  Asinh = "asinh",
  Atan = "atan",
  Atanh = "atanh",
  Avg = "avg",
  AvgOverTime = "avg_over_time",
  BottomK = "bottomk",
  Ceil = "ceil",
  Changes = "changes",
  Clamp = "clamp",
  ClampMax = "clamp_max",
  ClampMin = "clamp_min",
  Cos = "cos",
  Cosh = "cosh",
  Count = "count",
  CountOverTime = "count_over_time",
  CountScalar = "count_scalar",
  CountValues = "count_values",
  DayOfMonth = "day_of_month",
  DayOfWeek = "day_of_week",
  DayOfYear = "day_of_year",
  DaysInMonth = "days_in_month",
  Deg = "deg",
  Delta = "delta",
  Deriv = "deriv",
  DropCommonLabels = "drop_common_labels",
  Exp = "exp",
  Floor = "floor",
  Group = "group",
  HistogramQuantile = "histogram_quantile",
  HistogramAvg = "histogram_avg",
  HistogramCount = "histogram_count",
  HistogramSum = "histogram_sum",
  HistogramFraction = "histogram_fraction",
  HistogramStddev = "histogram_stddev",
  HistogramStdvar = "histogram_stdvar",
  HoltWinters = "holt_winters",
  Hour = "hour",
  Idelta = "idelta",
  Increase = "increase",
  Irate = "irate",
  LabelJoin = "label_join",
  LabelReplace = "label_replace",
  Last = "last",
  LastOverTime = "last_over_time",
  FirstOverTime = "first_over_time",
  Ln = "ln",
  Log10 = "log10",
  Log2 = "log2",
  Max = "max",
  MaxOverTime = "max_over_time",
  Min = "min",
  MinOverTime = "min_over_time",
  Minute = "minute",
  Month = "month",
  Pi = "pi",
  PredictLinear = "predict_linear",
  Present = "present",
  PresentOverTime = "present_over_time",
  Quantile = "quantile",
  QuantileOverTime = "quantile_over_time",
  Rad = "rad",
  Rate = "rate",
  Resets = "resets",
  Round = "round",
  Scalar = "scalar",
  Sgn = "sgn",
  Sin = "sin",
  Sinh = "sinh",
  Sort = "sort",
  SortDesc = "sort_desc",
  Sqrt = "sqrt",
  Stddev = "stddev",
  StddevOverTime = "stddev_over_time",
  Sum = "sum",
  SumOverTime = "sum_over_time",
  Tan = "tan",
  Tanh = "tanh",
  Time = "time",
  Timestamp = "timestamp",
  TopK = "topk",
  Vector = "vector",
  Year = "year",
  // Binary ops
  Addition = "__addition",
  Subtraction = "__subtraction",
  MultiplyBy = "__multiply_by",
  DivideBy = "__divide_by",
  Modulo = "__modulo",
  Exponent = "__exponent",
  EqualTo = "__equal_to",
  NotEqualTo = "__not_equal_to",
  GreaterThan = "__greater_than",
  LessThan = "__less_than",
  GreaterOrEqual = "__greater_or_equal",
  LessOrEqual = "__less_or_equal",
}

interface FuncItem {
  // 名称
  name: string;
  // 函数唯一key
  funcId: FuncId;
}

interface FuncTypeItem {
  type: string;
  children: FuncItem[];
}

// 函数配置
export const FUNC_TYPES: FuncTypeItem[] = [
  {
    type: "aggregate",
    children: [
      {
        funcId: FuncId.Sum,
        name: "Sum",
      },
      {
        funcId: FuncId.Avg,
        name: "Avg",
      },
      {
        funcId: FuncId.Min,
        name: "Min",
      },
      {
        funcId: FuncId.Max,
        name: "Max",
      },
      {
        funcId: FuncId.Count,
        name: "Count",
      },
      {
        funcId: FuncId.TopK,
        name: "TopK",
      },
      {
        funcId: FuncId.BottomK,
        name: "BottomK",
      },
    ],
  },
  {
    type: "range",
    children: [
      {
        funcId: FuncId.Changes,
        name: "Changes",
      },
      {
        funcId: FuncId.Rate,
        name: "Rate",
      },
      {
        funcId: FuncId.Delta,
        name: "Delta",
      },
      {
        funcId: FuncId.QuantileOverTime,
        name: "Quantile over time",
      },
      {
        funcId: FuncId.AvgOverTime,
        name: "Avg over time",
      },
      {
        funcId: FuncId.SumOverTime,
        name: "Sum over time",
      },
      {
        funcId: FuncId.MinOverTime,
        name: "Min over time",
      },
      {
        funcId: FuncId.MaxOverTime,
        name: "Max over time",
      },
      {
        funcId: FuncId.CountOverTime,
        name: "Count over time",
      },
      {
        funcId: FuncId.FirstOverTime,
        name: "First over time",
      },
      {
        funcId: FuncId.LastOverTime,
        name: "Last over time",
      },
    ],
  },
  {
    type: "instant",
    children: [
      {
        funcId: FuncId.Ln,
        name: "Ln",
      },
      {
        funcId: FuncId.Ceil,
        name: "Ceil",
      },
      {
        funcId: FuncId.Clamp,
        name: "Clamp",
      },
      {
        funcId: FuncId.ClampMax,
        name: "Clamp max",
      },
      {
        funcId: FuncId.ClampMin,
        name: "Clamp min",
      },
      {
        funcId: FuncId.Deg,
        name: "Deg",
      },
      {
        funcId: FuncId.Exp,
        name: "Exp",
      },
      {
        funcId: FuncId.Floor,
        name: "Floor",
      },

      {
        funcId: FuncId.Log10,
        name: "Log10",
      },
      {
        funcId: FuncId.Log2,
        name: "Log2",
      },

      {
        funcId: FuncId.Rad,
        name: "Rad",
      },
      {
        funcId: FuncId.Round,
        name: "Round",
      },
      {
        funcId: FuncId.Scalar,
        name: "Scalar",
      },
      {
        funcId: FuncId.Sgn,
        name: "Sgn",
      },
      {
        funcId: FuncId.Sort,
        name: "Sort",
      },
      {
        funcId: FuncId.SortDesc,
        name: "Sort desc",
      },
      {
        funcId: FuncId.Sqrt,
        name: "Sqrt",
      },
    ],
  },
  {
    type: "binary",
    children: [
      {
        funcId: FuncId.Addition,
        name: "Add scalar",
      },
      {
        funcId: FuncId.Subtraction,
        name: "Subtract scalar",
      },
      {
        funcId: FuncId.MultiplyBy,
        name: "Multiply by scalar",
      },
      {
        funcId: FuncId.DivideBy,
        name: "Divide by scalar",
      },
      {
        funcId: FuncId.Modulo,
        name: "Modulo by scalar",
      },
      {
        funcId: FuncId.Exponent,
        name: "Exponent",
      },
      {
        funcId: FuncId.EqualTo,
        name: "Equal to",
      },
      {
        funcId: FuncId.NotEqualTo,
        name: "Not equal to",
      },
      {
        funcId: FuncId.GreaterThan,
        name: "Great than",
      },
      {
        funcId: FuncId.LessThan,
        name: "Less than",
      },
      {
        funcId: FuncId.GreaterOrEqual,
        name: "Great or equal to",
      },
      {
        funcId: FuncId.LessOrEqual,
        name: "Less or equal to",
      },
    ],
  },
  {
    type: "trigonometric",
    children: [
      {
        name: "Acos",
        funcId: FuncId.Acos,
      },
      {
        name: "Acosh",
        funcId: FuncId.Acosh,
      },
      {
        name: "Asin",
        funcId: FuncId.Asin,
      },
      {
        name: "Asinh",
        funcId: FuncId.Asinh,
      },
      {
        name: "Atan",
        funcId: FuncId.Atan,
      },
      {
        name: "Atanh",
        funcId: FuncId.Atanh,
      },
      {
        name: "Cos",
        funcId: FuncId.Cos,
      },
      {
        name: "Cosh",
        funcId: FuncId.Cosh,
      },
      {
        name: "Sin",
        funcId: FuncId.Sin,
      },
      {
        name: "Sinh",
        funcId: FuncId.Sinh,
      },
      {
        name: "Tan",
        funcId: FuncId.Tan,
      },
      {
        name: "Tanh",
        funcId: FuncId.Tanh,
      },
    ],
  },
];
