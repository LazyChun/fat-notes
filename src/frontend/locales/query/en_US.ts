/**
 * query 模块国际化文案
 */
export default {
  "query.show.hide": "隐藏该数据项",
  "query.show.hide.text": "Hidden",
  "query.show.display": "展示该数据项",
  "query.maxPoints.label": "最大数据量",
  "query.maxPoints.label.hint":
    "每个数据序列最大的数据量个数，用于计算区间长度，最大数据量不可超过2000。",
  "query.minInterval.label": "最小间隔",
  "query.minInterval.label.hint":
    "每两条数据间最小的区间长度，建议设置值与数据上报频率一致",
  "query.interval.label": "间隔",
  "query.interval.label.hint":
    "实际用于查询的时间粒度，通过时间范围/最大数据量计算确定,该值永远大于等于最小间隔",
  "query.options.title": "选项",
  "query.options.type": "查询类型",
  "query.options.type.range": "Range",
  "query.options.type.instant": "Instant",
  "query.options.minStep": "最小步长",
  "query.options.minStep.hint":
    "针对各个查询项单独配置查询粒度，优先级高于全局配置，不受最小间隔配置限制，可以任意设置最小步长",
  "query.options.minStep.placeholder": "自动",
};
