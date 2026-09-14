/*
 * @Author: lazychun
 * @Date: 2026-09-15 00:59:32
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 00:59:32
 */
import dataTransform from "@/utils/dataTransform";

self.onmessage = function (event: {
  data: {
    framesType: string;
    queryResult: Query.WidgetDataResp;
    timeToNum?: boolean;
  };
}) {
  const { framesType, queryResult, timeToNum } = event.data;
  let resultFrames: Query.FrameData[] = [];
  if (framesType === "mergeByTime") {
    resultFrames = dataTransform.mergeFramesByTime(queryResult, timeToNum);
  }
  self.postMessage(resultFrames);
};
