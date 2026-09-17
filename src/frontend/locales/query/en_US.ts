/**
 * query 模块国际化文案
 */
export default {
  "query.show.hide": "Hide this data item",
  "query.show.hide.text": "Hidden",
  "query.show.display": "Show this data item",
  "query.maxPoints.label": "Max data points",
  "query.maxPoints.label.hint": "Maximum number of data points per series, used to compute interval length; cannot exceed 2000.",
  "query.minInterval.label": "Min interval",
  "query.minInterval.label.hint": "Minimum interval between two data points; recommended to match the data reporting frequency",
  "query.interval.label": "Interval",
  "query.interval.label.hint": "Time granularity actually used for the query, computed from time range / max data points; always greater than or equal to the min interval",
  "query.options.title": "Options",
  "query.options.type": "Query type",
  "query.options.type.range": "Range",
  "query.options.type.instant": "Instant",
  "query.options.minStep": "Min step",
  "query.options.minStep.hint": "Per-query granularity override; takes priority over global settings, ignores the min interval limit, and can be set freely",
  "query.options.minStep.placeholder": "Auto",
};
