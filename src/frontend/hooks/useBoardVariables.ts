import { useMemo } from "react";
import { useAppSelector } from "reducers/store";
import {
  collectBoardVariableValues,
  collectSystemVariableValues,
  toMentionVars,
  toSystemMentionVars,
} from "@/utils/boardVariable";

const useSystemVariableList = () =>
  useAppSelector((state) => state.systemData.variables);

// 当前仪表盘里卡片变量的显示值。未在卡片上改过时用默认值
const useRawBoardVariables = (boardId?: string) => {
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

// 卡片变量覆盖同名系统变量
const useBoardVariables = (boardId?: string) => {
  const boardValues = useRawBoardVariables(boardId);
  const systemVariables = useSystemVariableList();
  const systemValues = useMemo(
    () => collectSystemVariableValues(systemVariables),
    [systemVariables],
  );
  return useMemo(
    () => ({ ...systemValues, ...boardValues }),
    [systemValues, boardValues],
  );
};

// 输入框按下 $ 时的候选项。系统变量排在其他变量下面
const useBoardVariableMentions = (boardId?: string) => {
  const boardValues = useRawBoardVariables(boardId);
  const systemVariables = useSystemVariableList();
  return useMemo(() => {
    const boardVars = toMentionVars(boardValues);
    const systemVars = toSystemMentionVars(
      systemVariables,
      new Set(boardVars.map((item) => item.name)),
    );
    return [...boardVars, ...systemVars];
  }, [boardValues, systemVariables]);
};

export { useBoardVariableMentions, useRawBoardVariables };

export default useBoardVariables;
