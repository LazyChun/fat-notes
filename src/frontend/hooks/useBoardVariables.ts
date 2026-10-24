import { useMemo } from "react";
import { useAppSelector } from "reducers/store";
import { collectBoardVariableValues } from "@/utils/boardVariable";

// 当前仪表盘里所有变量的显示值。未在卡片上改过时用默认值
const useBoardVariables = (boardId?: string) => {
  const blocks = useAppSelector(
    (state) => state.board.boards.find((item) => item.id === boardId)?.blocks,
  );
  const runtime = useAppSelector((state) =>
    boardId ? state.boardVariable.values[boardId] : undefined,
  );
  return useMemo(
    () => collectBoardVariableValues(blocks, runtime),
    [blocks, runtime],
  );
};

export default useBoardVariables;
