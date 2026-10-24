import { useMemo } from "react";
import { useAppSelector } from "reducers/store";
import {
  collectBoardVariableValues,
  toMentionVars,
} from "@/utils/boardVariable";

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

// 输入框按下 $ 时的候选项
const useBoardVariableMentions = (boardId?: string) => {
  const values = useBoardVariables(boardId);
  return useMemo(() => toMentionVars(values), [values]);
};

export { useBoardVariableMentions };

export default useBoardVariables;
