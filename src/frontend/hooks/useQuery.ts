/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:56:21
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-15 03:00:23
 */
import { useSafeState } from "ahooks";
import { useContext, useRef } from "react";
import { TimeContext, BlockFrameContext } from "contexts";
import { useExecute } from "hooks";
import useDbs from "./useDbs";
import { block } from "utils";
import { isEmpty, isEqual } from "lodash";
import { useAppSelector } from "reducers/store";
interface UseQueryProps {
  bConfig: Block.Item;
  // 初始化立即加载
  loadImmediately?: boolean;
  // 合并的frame类型
  mergeFramesType?: string;
  // 时间是否转换为数字
  timeToNum?: boolean;
}

// 卡片数据查询
const useQuery = (props: UseQueryProps) => {
  const {
    bConfig,

    loadImmediately,
    mergeFramesType = "mergeByTime",
    timeToNum = true,
  } = props;
  const [loading, setLoading] = useSafeState(true);
  // 查询的结果是否为空
  const [empty, setEmpty] = useSafeState(true);
  const { startTime, endTime, refreshTime } = useContext(TimeContext);
  const { setLoading: setFLoading } = useContext(BlockFrameContext);
  const [queryResult, setQueryResult] = useSafeState<Query.BlockDataResp>();
  const [mergeFrames, setMergeFrames] = useSafeState<Query.FrameData[]>([]);
  const reqParams = bConfig.reqParams;
  const { getDbColByDsColIdAndQuery } = useDbs();
  const reqSeq = useRef(0);
  const eItems = useAppSelector(
    (state) =>
      state.eventAction.actionsStorage?.[bConfig.boardId]?.filter((item) => {
        return (
          item.boardId === bConfig.boardId && item.toBlockId === bConfig.id
        );
      }) || [],
    isEqual,
  );
  // 配置保存后的刷新标记
  const blockRefreshKey = useAppSelector(
    (state) => state.blockEdit.blockRefreshKeys?.[bConfig.id],
  );

  const qryData = async () => {
    if (!(startTime && endTime)) {
      return;
    }
    // #region debug-point D:query-start
    const __t0 = performance.now();
    fetch("http://127.0.0.1:7777/event", {
      method: "POST",
      body: JSON.stringify({
        sessionId: "edit-drawer-lag",
        runId: "pre-fix",
        hypothesisId: "D",
        location: "useQuery.ts:qryData:start",
        msg: "[DEBUG] query start",
        data: { blockId: bConfig?.id },
        ts: Date.now(),
      }),
    }).catch(() => {});
    // #endregion
    const seq = ++reqSeq.current;
    setLoading(true);
    setFLoading?.(true);
    const resp = await $.post<Query.BlockDataResp>("app/query/getData", {
      ...block.makeQueryRepParams(reqParams, eItems, (query, dsColId) =>
        dsColId ? getDbColByDsColIdAndQuery(dsColId, query)?.name : undefined,
      ),
      startTime,
      endTime,
    });
    if (seq !== reqSeq.current) {
      return;
    }
    if (resp.isOk) {
      const results = resp.data;
      setQueryResult(results);
      if (
        isEmpty(results) ||
        !results.find((r) => r.frames?.find((f) => !isEmpty(f.values)))
      ) {
        setEmpty(true);
      } else {
        if (empty) {
          setEmpty(false);
        }
      }
      if (mergeFramesType !== "none") {
        const mFrames = await new Promise<Query.FrameData[]>((resolve) => {
          const worker = new Worker(
            new URL("./worker/queryWorker.ts", import.meta.url),
            {
              type: "module",
            },
          );
          worker.postMessage({
            framesType: mergeFramesType,
            queryResult: results,
            timeToNum,
          });
          worker.onmessage = (e) => {
            resolve(e.data);
            worker.terminate();
          };
        });
        setMergeFrames(mFrames);
      }
    } else {
      $.error(resp.message);
    }
    setLoading(false);
    setFLoading?.(false);
    // #region debug-point D:query-done
    fetch("http://127.0.0.1:7777/event", {
      method: "POST",
      body: JSON.stringify({
        sessionId: "edit-drawer-lag",
        runId: "pre-fix",
        hypothesisId: "D",
        location: "useQuery.ts:qryData:done",
        msg: "[DEBUG] query done",
        data: {
          blockId: bConfig?.id,
          durMs: Math.round(performance.now() - __t0),
        },
        ts: Date.now(),
      }),
    }).catch(() => {});
    // #endregion
  };

  useExecute(
    () => {
      if (!!reqParams) {
        qryData();
      }
    },
    [refreshTime, eItems, blockRefreshKey],
    loadImmediately,
  );

  return {
    qryData,
    loading,
    queryResult,
    mergeFrames,
    empty,
    startTime,
    endTime,
  };
};

export default useQuery;
