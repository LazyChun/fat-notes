import { useContext, useMemo, useRef } from "react";
import { isEqual } from "lodash";
import { TimeContext } from "contexts";
import { useAppSelector } from "reducers/store";
import { block as blockUtil } from "utils";

// 卡片查询时间。被时间过滤器连上后，用过滤器时间替换全局时间
const useBlockQueryTime = (
  item?: Pick<Block.Item, "id" | "boardId"> | null,
) => {
  const globalTime = useContext(TimeContext);
  const boardId = item?.boardId;
  const blockId = item?.id;
  const blocks = useAppSelector(
    (state) =>
      state.board.boards.find((board) => board.id === boardId)?.blocks,
  );
  const events = useAppSelector(
    (state) =>
      (boardId && blockId
        ? state.eventAction.actionsStorage?.[boardId]?.filter(
            (event) => event.toBlockId === blockId && event.type === "filter",
          )
        : []) || [],
    isEqual,
  );
  const bumpRef = useRef(0);
  const rangeKeyRef = useRef("");

  return useMemo(() => {
    if (!blockId) {
      return globalTime;
    }
    const range = blockUtil.resolveTimeFilterQuery(blocks, blockId, events);
    if (!range) {
      return globalTime;
    }
    const rangeKey = `${range.relativeTime}|${range.startTime}|${range.endTime}`;
    if (rangeKeyRef.current !== rangeKey) {
      rangeKeyRef.current = rangeKey;
      bumpRef.current += 1;
    }
    return {
      ...globalTime,
      startTime: range.startTime,
      endTime: range.endTime,
      relativeTime: range.relativeTime,
      refreshTime: (globalTime.refreshTime || 0) + bumpRef.current,
    };
  }, [blockId, blocks, events, globalTime]);
};

export default useBlockQueryTime;
