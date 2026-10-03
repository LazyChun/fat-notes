import { expression as expressionUtil, color, block, time, basic } from "utils";
import {
  flatMap,
  groupBy,
  head,
  isEmpty,
  isNil,
  last,
  max,
  maxBy,
  minBy,
  reverse,
  uniq,
  keysIn,
  uniqBy,
  omit,
} from "lodash";
import dayjs from "dayjs";
// x 轴时间跨度（毫秒）分档
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** [跨度下限, x轴标签格式] */
const X_LABEL_TIERS: Array<[number, string]> = [
  [7 * DAY, "MM-DD"],
  [DAY, "MM-DD HH:mm"],
  [20 * MINUTE, "HH:mm"],
  [0, "HH:mm:ss"],
];
// x轴时间格式化（按查询跨度分档选择格式）
const tickTimeLabel = (
  queryTime: { startTime: string; endTime: string },
  value: Date | number | string,
) => {
  const span =
    new Date(queryTime.endTime).getTime() -
    new Date(queryTime.startTime).getTime();
  const format =
    X_LABEL_TIERS.find(([threshold]) => span > threshold)?.[1] || "HH:mm:ss";
  return dayjs(value).format(format);
};

// 获取序列名称
const getQuerySerieName = (
  metricName: string,
  dimensions: Query.FieldDimension[],
  dimensionFrames: Query.FrameData[],
) => {
  if (isEmpty(dimensions)) {
    return metricName;
  }
  return (
    metricName + "_" + dimensions.map((d) => `${d.name}:${d.value}`).join("_")
  );
};

const getExpressionSerieName = (
  expressionQuery: Block.Query,
  querySerieNames: QuerySeireNames,
  fields: Query.Field[],
  expressFields: Query.ExpressField[],
) => {
  const expressionConfig = expressionQuery.expressionConfig;
  if (expressionConfig.type === "math") {
    const expression = expressionConfig.mathValue;
    const vars = reverse(expressionUtil.getExpressionVars(expression));
    let eName = expression;
    if (expressFields.length) {
      vars.forEach((item) => {
        const eField = expressFields.find((f) => f.queryRefId === item);
        const field = fields.find((f) => f.id === eField.fieldId);
        if (field) {
          const rValue = querySerieNames[field.id];
          eName = eName.replaceAll(item, rValue);
        }
      });
    }
    return eName;
  }
  return expressionQuery.refId + "";
};

// 获取表达式指标名称
const getExpressionMetricName = (
  expressionQuery: Block.Query,
  fields: Query.Field[],
) => {
  const expressionConfig = expressionQuery.expressionConfig;
  if (expressionConfig?.type === "math") {
    const expression = expressionConfig.mathValue;
    const vars = reverse(expressionUtil.getExpressionVars(expression));
    let eName = expression;
    vars.forEach((item) => {
      const field = fields.find((f) => f.queryRefId === item);
      if (field) {
        eName = eName.replaceAll(item, field.name);
      }
    });
  }
  return expressionQuery?.refId + "";
};

interface QuerySeireNames {
  [serieId: string]: string;
}

// 获取querySerieNames
const getQuerySerieNames = (
  queries: Block.Query[],
  frames: Query.FrameData[],
) => {
  const querySeriesNames: QuerySeireNames = {};
  const dataFrame = frames[0];
  const dimensionFrames = frames.slice(1);
  dataFrame.fields
    ?.filter((field) => {
      const query = queries.find((q) => q.refId === field.queryRefId);
      return query?.type === "query";
    })
    .forEach((field) => {
      querySeriesNames[field.id] = getQuerySerieName(
        field.name,
        field.dimensions,
        dimensionFrames,
      );
    });

  return querySeriesNames;
};

// 转化为热力图数据
const toHeatData = (
  frames: Query.FrameData[],
  bConfig: Block.Item,
  startTime: string,
  endTime: string,
): {
  series: Draw.HeatSerie[];
  xValues: string[];
  yValues: string[];
  minValue: number;
  maxValue: number;
  heatData: Draw.HeatValue[];
} => {
  const dataFrame = frames[0];
  const values = dataFrame?.values || [];
  let minValue = 0;
  let maxValue = 1;
  if (!dataFrame || isEmpty(values)) {
    return {
      series: [],
      xValues: [],
      yValues: [],
      heatData: [],
      minValue,
      maxValue,
    };
  }
  const timeValues = values[0] || [];
  const queries = bConfig.reqParams.queries;
  const querySeriesNames: QuerySeireNames = getQuerySerieNames(queries, frames);
  const queryFormats = bConfig.commonOptions?.queryFormats || [];
  const series: Draw.HeatSerie[] = [];
  dataFrame.fields?.forEach((field, fIndex) => {
    if (fIndex > 0) {
      const yIndex = fIndex - 1;
      const query = queries.find((q) => q.refId === field.queryRefId);
      if (query) {
        let serieName = querySeriesNames[field.id];
        let metricNames: string[] = [field.name];
        if (query?.type === "expression") {
          serieName = getExpressionSerieName(
            query,
            querySeriesNames,
            dataFrame.fields,
            field.expressFields || [],
          );
          metricNames =
            field.expressFields
              ?.map((f) => {
                const field = dataFrame.fields.find(
                  (item) => item.id === f.fieldId,
                );
                if (field) {
                  return field.name;
                }
                return "";
              })
              .filter((name) => name) || [];
        }
        const queryFormat = queryFormats.find((f) => f.queryId === query?.id);
        const fieldValues = (values[fIndex + 1] || []).map((v) => Number(v));

        const heatSerie: Draw.HeatSerie = {
          id: field.id,
          queryId: query.id,
          yIndex,
          metricNames: metricNames,
          name: serieName,
          queryRefId: field.queryRefId,
          unit: queryFormat?.customUnit || field.unit,
          precision: isNil(queryFormat?.precision)
            ? field.precision
            : queryFormat?.precision,
          valueConversion: queryFormat?.valueConversion,
          enUnit: queryFormat?.enUnit,
          autoCarryOverOfUnits: queryFormat?.autoCarryOverOfUnits,
          dimensions: field.dimensions,
          value:
            fieldValues?.map((value, index) => {
              return [index, yIndex, value];
            }) || [],
        };
        series.push(heatSerie);
      }
    }
  });
  const heatData = flatMap(series.map((serie) => serie.value));
  if (!isEmpty(heatData)) {
    maxValue = Number(last(maxBy(heatData, (item) => last(item))));
    minValue = Number(last(minBy(heatData, (item) => last(item))));
  }
  return {
    series,
    xValues: timeValues.map((time) => {
      return tickTimeLabel({ startTime, endTime }, time);
    }),
    yValues: series.map((serie) => serie.name),
    heatData: heatData,
    minValue: minValue,
    maxValue: maxValue,
  };
};

// 转化为列表数据
const toTableRows = (
  frames: Query.FrameData[],
  bConfig: Block.Item,
): { cols: Draw.TableColInfo[]; rows: Draw.TableRow[] } => {
  const dataFrame = frames[0];
  if (!dataFrame) {
    return { cols: [], rows: [] };
  }
  const tableConf = bConfig.options?.table;
  const values = dataFrame?.values || [];
  const fields = dataFrame.fields || [];
  const timeValues = values[0] || [];
  const tableCols: Draw.TableColInfo[] = [];
  const groupFields = groupBy(fields, (f) => f.queryRefId);
  const queries = bConfig.reqParams?.queries;
  const queryFormats = bConfig.commonOptions?.queryFormats || [];
  keysIn(groupFields).forEach((gKey) => {
    const gFields = groupFields[gKey];
    const gField = head(gFields);
    if (gField) {
      const query = queries.find((q) => q.refId === gField.queryRefId);
      let metricName = gField.name;
      if (query?.type === "expression") {
        metricName = block.getExpressionMetricName(query, dataFrame);
      }
      const queryFormat = queryFormats.find((f) => f.queryId === query?.id);
      const newTableCol: Draw.TableColInfo = {
        id: basic.uuid(),
        queryRefId: gField.queryRefId,
        queryId: query?.id || "T",
        name: metricName,
        colType: gField.colType,
        field: gField,
        unit: queryFormat?.customUnit || gField.unit,
        precision: isNil(queryFormat?.precision)
          ? gField.precision
          : queryFormat?.precision,
        valueConversion: queryFormat?.valueConversion,
        enUnit: queryFormat?.enUnit,
        autoCarryOverOfUnits: queryFormat?.autoCarryOverOfUnits,
      };
      tableCols.push(newTableCol);
    }
  });
  const allDimensions = uniqBy(flatMap(fields.map((f) => f.dimensions)), (d) =>
    $.toKey(omit(d, ["value"])),
  ).filter((d) => d);
  allDimensions.forEach((item) => {
    const newTableCol: Draw.TableColInfo = {
      id: basic.uuid(),
      name: item.name,
      colType: "dimension",
      queryId: "",
      queryRefId: "",
      dimensionInfo: item,
    };
    tableCols.push(newTableCol);
  });
  const rows: Draw.TableRow[] = [];
  dataFrame.fields?.forEach((field, fIndex) => {
    const query = queries.find((q) => q.refId === field.queryRefId);
    if (query) {
      const fieldValues = values[fIndex];
      fieldValues?.forEach((value, index) => {
        const timeValue = dayjs(timeValues[index]).format(time.TIME_FORMAT);
        let newRow: Draw.TableRow = { key: basic.uuid() };
        tableCols.forEach((col) => {
          if (col.colType === "time") {
            newRow[col.id] = timeValue;
          } else if (col.colType === "metric") {
            newRow[col.id] = value;
          } else if (col.colType === "dimension") {
            const dims = field.dimensions || [];
            const dim = dims.find(
              (d) =>
                $.toKey(omit(d, "value")) ===
                $.toKey(omit(col.dimensionInfo, "value")),
            );

            newRow[col.id] = dim?.value;
          }
        });
        rows.push(newRow);
      });
    }
  });

  return { cols: tableCols, rows };
};

// 转化为雷达数据
const toRadarLines = (
  frames: Query.FrameData[],
  bConfig: Block.Item,
): Draw.RadarLine[] => {
  const radar = bConfig.options?.radar;
  const dataFrame = frames[0];
  const values = dataFrame?.values || [];
  if (!dataFrame || isEmpty(values)) {
    return [];
  }
  const queries = bConfig.reqParams.queries || [];
  const timeValues = values[0] || [];
  const querySeriesNames: QuerySeireNames = getQuerySerieNames(queries, frames);
  const queryFormats = bConfig.commonOptions?.queryFormats || [];
  // 单时间数据 即时间间隔为当前时间范围
  const oneTime = timeValues.length === 1;
  const series: Draw.RadarSerie[] = [];
  const lineColors = radar?.lineColors || [];
  dataFrame.fields?.forEach((field, fIndex) => {
    const query = queries.find((q) => q.refId === field.queryRefId);
    if (query) {
      let serieName = querySeriesNames[field.id];
      let metricNames: string[] = [field.name];
      let dims = field.dimensions || [];
      if (query?.type === "expression") {
        serieName = getExpressionSerieName(
          query,
          querySeriesNames,
          dataFrame.fields,
          field.expressFields || [],
        );
        metricNames =
          field.expressFields
            ?.map((f) => {
              const field = dataFrame.fields.find(
                (item) => item.id === f.fieldId,
              );
              if (field) {
                return field.name;
              }
              return "";
            })
            .filter((name) => name) || [];
        const dFields = field.expressFields
          ?.map((f) => {
            const dField = dataFrame.fields.find(
              (item) => item.id === f.fieldId,
            );
            return dField;
          })
          .filter((f) => f);
        dFields.forEach((f) => (dims = dims.concat(f.dimensions)));
      }
      const queryFormat = queryFormats.find((f) => f.queryId === query?.id);
      const fieldValues = values[fIndex];

      fieldValues?.forEach((value, index) => {
        if (!isNil(value)) {
          const timeValue = dayjs(timeValues[index]).format(time.TIME_FORMAT);
          let metricName = field.name;
          if (query?.type === "expression") {
            metricName = block.getExpressionMetricName(query, dataFrame);
          }
          const radarSerie: Draw.RadarSerie = {
            id: field.id,
            queryId: query.id,
            queryType: query.type,
            metricNames: metricNames,
            metricName: metricName,
            name: serieName + (oneTime ? "" : "_" + timeValue),
            queryRefId: field.queryRefId,
            unit: queryFormat?.customUnit || field.unit,
            precision: isNil(queryFormat?.precision)
              ? field.precision
              : queryFormat?.precision,
            valueConversion: queryFormat?.valueConversion,
            enUnit: queryFormat?.enUnit,
            autoCarryOverOfUnits: queryFormat?.autoCarryOverOfUnits,
            dimensions: dims,
            value: Number(value),
            time: timeValue,
          };
          series.push(radarSerie);
        }
      });
    }
  });

  const seriesGroup = groupBy(series, (s) => $.toKey(s.dimensions) + s.time);
  const lines: Draw.RadarLine[] = [];
  const gKeys = keysIn(seriesGroup);
  gKeys.forEach((gKey) => {
    const gSeries = seriesGroup[gKey];
    const firstSerie = head(gSeries);
    const dims = firstSerie?.dimensions;
    let name = dims.map((d) => `${d.name}:${d.value}`).join("_");
    name = oneTime ? name : firstSerie.time + "_" + name;
    const newLine: Draw.RadarLine = {
      id: basic.uuid(),
      name: name,
      series: gSeries,
      color: "",
      metricNames: uniq(flatMap(gSeries.map((gS) => gS.metricNames))),
    };
    lines.push(newLine);
  });
  const colors = color.getColorsByTheme(bConfig.commonOptions.graphTheme);
  const formatLines = lines.map((item, index) => {
    if (!item.color) {
      const colorValue = color.getColorByIndex(colors, index);
      return { ...item, color: colorValue };
    }
    return item;
  });
  return formatLines;
};

// K线图数据转化
// 4个查询项分别代表 开盘、收盘、最低、最高 值。
// 按时间轴对齐所有查询的值，形成 [open, close, low, high] 蜡烛数组
// Note: 使用趋势图的合并数据帧思路，frames[0].fields 为所有查询合并后的列
// 为所有查询项构建对应的数值数组，与 timeValues 对齐
const buildQueryValues = (
  queries: Block.Query[],
  dataFrame: Query.FrameData,
  timeValues: Query.Values,
  toNum: (v: Query.Value) => number | null,
): Record<string, (number | null)[]> => {
  const result: Record<string, (number | null)[]> = {};
  const values = dataFrame?.values || [];
  const fields = dataFrame?.fields || [];
  queries.forEach((query) => {
    const fieldIdx = fields.findIndex(
      (f: Query.Field) => f.queryRefId === query.refId,
    );
    if (fieldIdx < 0) {
      result[query.id] = timeValues.map((): null => null);
      return;
    }
    const fieldValues = values[fieldIdx] || [];
    result[query.id] = timeValues.map((_, i) => toNum(fieldValues[i]));
  });
  return result;
};

// 折线图数据转化
// 每个查询项对应一条折线，按时间列对齐所有查询的值
// 无时间列时（如数据表查询），x轴退化为行序号
const toLineData = (
  frames: Query.FrameData[],
  bConfig: Block.Item,
): Draw.LineData => {
  const empty: Draw.LineData = {
    timeValues: [],
    isTime: false,
    series: [],
  };
  const dataFrame = frames[0];
  const values = dataFrame?.values || [];
  if (!dataFrame || isEmpty(values)) {
    return empty;
  }
  const queries = bConfig.reqParams?.queries || [];
  const querySeriesNames = getQuerySerieNames(queries, frames);
  const queryFormats = bConfig.commonOptions?.queryFormats || [];
  const fields = dataFrame.fields || [];
  // 时间列下标，-1表示无时间列
  const timeIndex = fields.findIndex((f) => f.id === "time");
  const isTime = timeIndex >= 0;
  const rowValues = timeIndex >= 0 ? values[timeIndex] || [] : values[0] || [];
  const timeValues =
    timeIndex >= 0
      ? (rowValues as (string | number)[])
      : rowValues.map((_, i) => i + 1);
  if (isEmpty(timeValues)) {
    return empty;
  }

  const toNum = (v: Query.Value): number | null => {
    if (isNil(v) || v === "") {
      return null;
    }
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  const themeColors = color.getColorsByTheme(bConfig.commonOptions?.graphTheme);
  const series: Draw.LineSerie[] = [];
  fields.forEach((field, fIndex) => {
    if (fIndex === timeIndex) {
      return;
    }
    const query = queries.find((q) => q.refId === field.queryRefId);
    if (!query) {
      return;
    }
    let serieName = querySeriesNames[field.id];
    if (query.type === "expression") {
      serieName = getExpressionSerieName(
        query,
        querySeriesNames,
        fields,
        field.expressFields || [],
      );
    }
    const queryFormat = queryFormats.find((f) => f.queryId === query.id);
    const fieldValues = values[fIndex] || [];
    series.push({
      id: field.id,
      queryId: query.id,
      queryRefId: field.queryRefId,
      name: serieName,
      unit: queryFormat?.customUnit || field.unit,
      precision: isNil(queryFormat?.precision)
        ? field.precision
        : queryFormat?.precision,
      valueConversion: queryFormat?.valueConversion,
      enUnit: queryFormat?.enUnit,
      autoCarryOverOfUnits: queryFormat?.autoCarryOverOfUnits,
      dimensions: field.dimensions,
      values: timeValues.map((_, i) => toNum(fieldValues[i])),
      color: color.getColorByIndex(themeColors, series.length),
    });
  });

  const units = uniq(
    series.map((s) => s.unit).filter((u) => !isNil(u) && u !== ""),
  );
  const precisions = series
    .map((s) => s.precision)
    .filter((p) => !isNil(p)) as number[];

  return {
    timeValues,
    isTime,
    series,
    unit: units.length === 1 ? (head(units) as string) : undefined,
    precision: precisions.length ? (max(precisions) as number) : undefined,
  };
};

// 饼图数据转化
// 每个数值点为一个分片；单时间数据名称不带时间后缀，
// 多时间数据名称追加时间后缀以区分分片
const toPieData = (
  frames: Query.FrameData[],
  bConfig: Block.Item,
): Draw.RatioSerie[] => {
  const dataFrame = frames[0];
  const values = dataFrame?.values || [];
  if (!dataFrame || isEmpty(values)) {
    return [];
  }
  const queries = bConfig.reqParams?.queries || [];
  const querySeriesNames = getQuerySerieNames(queries, frames);
  const queryFormats = bConfig.commonOptions?.queryFormats || [];
  const fields = dataFrame.fields || [];
  // 时间列下标，-1表示无时间列
  const timeIndex = fields.findIndex((f) => f.id === "time");
  const timeValues = timeIndex >= 0 ? values[timeIndex] || [] : [];
  // 单时间数据 即时间间隔为当前时间范围
  const oneTime = timeValues.length <= 1;

  const series: Draw.RatioSerie[] = [];
  fields.forEach((field, fIndex) => {
    if (fIndex === timeIndex) {
      return;
    }
    const query = queries.find((q) => q.refId === field.queryRefId);
    if (!query) {
      return;
    }
    let serieName = querySeriesNames[field.id];
    let metricNames: string[] = [field.name];
    if (query.type === "expression") {
      serieName = getExpressionSerieName(
        query,
        querySeriesNames,
        fields,
        field.expressFields || [],
      );
      metricNames =
        field.expressFields
          ?.map((f) => {
            const eField = fields.find((item) => item.id === f.fieldId);
            return eField ? eField.name : "";
          })
          .filter((name) => name) || [];
    }
    const queryFormat = queryFormats.find((f) => f.queryId === query.id);
    const fieldValues = values[fIndex] || [];
    fieldValues.forEach((value, index) => {
      if (isNil(value)) {
        return;
      }
      series.push({
        id: field.id,
        queryId: query.id,
        queryRefId: field.queryRefId,
        metricNames,
        name:
          serieName +
          (oneTime
            ? ""
            : "_" + dayjs(timeValues[index]).format(time.TIME_FORMAT)),
        unit: queryFormat?.customUnit || field.unit,
        precision: isNil(queryFormat?.precision)
          ? field.precision
          : queryFormat?.precision,
        valueConversion: queryFormat?.valueConversion,
        enUnit: queryFormat?.enUnit,
        autoCarryOverOfUnits: queryFormat?.autoCarryOverOfUnits,
        dimensions: field.dimensions,
        value: Number(value),
      });
    });
  });
  return series;
};

const toCandlestickData = (
  frames: Query.FrameData[],
  bConfig: Block.Item,
): Draw.CandlestickData => {
  const empty: Draw.CandlestickData = { timeValues: [], candles: [] };
  const candlestick = bConfig.options?.candlestick;
  const dataFrame = frames[0];
  const values = dataFrame?.values || [];
  if (!dataFrame || isEmpty(values)) {
    return empty;
  }
  const queries = bConfig.reqParams?.queries || [];
  const timeValues = values[0] || [];
  if (!timeValues.length) {
    return empty;
  }

  // 通过 queryId 找到对应的 query、field 及 fieldIndex
  const pickFieldIndex = (queryId?: string): number => {
    if (!queryId) return -1;
    const query = queries.find((q) => q.id === queryId);
    if (!query) return -1;
    const fieldIndex = dataFrame.fields?.findIndex(
      (f) => f.queryRefId === query.refId,
    );
    return isNil(fieldIndex) ? -1 : fieldIndex;
  };

  const openIdx = pickFieldIndex(candlestick?.openQueryId);
  const closeIdx = pickFieldIndex(candlestick?.closeQueryId);
  const lowIdx = pickFieldIndex(candlestick?.lowQueryId);
  const highIdx = pickFieldIndex(candlestick?.highQueryId);

  const getFieldValues = (idx: number): Query.Values => {
    if (idx < 0) return [];
    return values[idx] || [];
  };
  const openValues = getFieldValues(openIdx);
  const closeValues = getFieldValues(closeIdx);
  const lowValues = getFieldValues(lowIdx);
  const highValues = getFieldValues(highIdx);

  const toNum = (v: Query.Value): number | null => {
    if (isNil(v) || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  const candles: Draw.CandlestickValue[] = timeValues.map((_, i) => {
    return [
      toNum(openValues[i]),
      toNum(closeValues[i]),
      toNum(lowValues[i]),
      toNum(highValues[i]),
    ];
  });

  const fields = dataFrame.fields || [];
  const metricNameAt = (idx: number) =>
    idx >= 0 ? fields[idx]?.name : undefined;
  const unitAt = (idx: number) => (idx >= 0 ? fields[idx]?.unit : undefined);
  const precisionAt = (idx: number) =>
    idx >= 0 ? fields[idx]?.precision : undefined;

  const units = uniq(
    [unitAt(openIdx), unitAt(closeIdx), unitAt(lowIdx), unitAt(highIdx)].filter(
      (u) => !isNil(u) && u !== "",
    ),
  );
  const precisions = [
    precisionAt(openIdx),
    precisionAt(closeIdx),
    precisionAt(lowIdx),
    precisionAt(highIdx),
  ].filter((p) => !isNil(p)) as number[];

  return {
    timeValues: timeValues as (string | number)[],
    candles,
    openMetricName: metricNameAt(openIdx),
    closeMetricName: metricNameAt(closeIdx),
    lowMetricName: metricNameAt(lowIdx),
    highMetricName: metricNameAt(highIdx),
    unit: units.length === 1 ? (head(units) as string) : undefined,
    precision: precisions.length ? (max(precisions) as number) : undefined,
    queryValues: buildQueryValues(queries, dataFrame, timeValues, toNum),
  };
};

export default {
  toTableRows,
  toHeatData,
  toRadarLines,
  toLineData,
  toPieData,
  toCandlestickData,
  tickTimeLabel,
};
