/*
 * @Author: lazychun
 * @Date: 2026-09-14 21:34:31
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 21:34:31
 */
import { sortBy } from "lodash";
import dayjs from "dayjs";

/** 按照时间轴对齐并合并多个查询的帧数据 */
const mergeFramesByTime = (
  queryResponses: Query.QueryData[],
  convertTimeToNumber?: boolean,
) => {
  // 1. 收集所有出现过的时间点
  let timeSet = new Set<Query.Value>();
  for (const response of queryResponses) {
    for (const frame of response.frames) {
      const timeValues = frame.values[0];
      if (timeValues) {
        for (const t of timeValues) {
          timeSet.add(t);
        }
      }
    }
  }

  // 2. 对时间去重并排序
  const sortedUniqueTimes = sortBy(Array.from(timeSet), (t) =>
    dayjs(t).valueOf(),
  );

  // 构建时间到索引的映射，提高后续查找效率
  const timeToIndexMap = new Map<Query.Value, number>();
  sortedUniqueTimes.forEach((t, i) => timeToIndexMap.set(t, i));

  // 3. 初始化基础数据结构
  const combinedFields: Query.Field[] = [
    { id: "time", colType: "time", dataType: "date", name: "Time" },
  ];

  // 决定第一列（时间列）的格式
  const baseTimeColumn: Query.Values = convertTimeToNumber
    ? sortedUniqueTimes.map((t) => dayjs(t).valueOf())
    : sortedUniqueTimes;

  const combinedValues: Query.Values[] = [baseTimeColumn];
  const dimensionFrames: Query.FrameData[] = [];

  // 4. 遍历填充各指标列和维度信息
  for (const response of queryResponses) {
    for (const frame of response.frames) {
      if (frame.type === "normal") {
        const timeCol = frame.values[0];
        const valCol = frame.values[1];

        // 创建一个全为 null 的数组，长度与去重后的时间轴一致
        const alignedValues: Query.Value[] = Array(
          sortedUniqueTimes.length,
        ).fill(null);

        // 根据时间映射填入对应的数值
        for (let i = 0; i < timeCol.length; i++) {
          const t = timeCol[i];
          const mappedIndex = timeToIndexMap.get(t);
          if (mappedIndex !== undefined) {
            alignedValues[mappedIndex] = valCol[i];
          }
        }

        combinedValues.push(alignedValues);

        // 提取 metric 字段
        const metricField = frame.fields.find((f) => f.colType === "metric");
        if (metricField) {
          combinedFields.push({
            ...metricField,
            queryRefId: response.queryRefId,
            expressFields: frame.expressFields,
          });
        }
      } else if (frame.type === "displayCol") {
        // 处理维度展示列
        const transformedFields = frame.fields.map((f) => ({
          ...f,
          queryRefId: response.queryRefId,
        }));
        dimensionFrames.push({
          ...frame,
          fields: transformedFields,
        });
      }
    }
  }

  const primaryDataFrame: Query.FrameData = {
    type: "normal",
    fields: combinedFields,
    values: combinedValues,
  };

  return [primaryDataFrame, ...dimensionFrames];
};

export default { mergeFramesByTime };
