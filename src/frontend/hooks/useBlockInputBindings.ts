/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:41:56
 * @Last Modified by: zhangchun
 * @Last Modified time: 2026-09-15 23:47:22
 */
import { useContext, useMemo } from "react";
import { BlockContext } from "contexts";
import { useAppSelector } from "reducers/store";
import useBoardVariables from "./useBoardVariables";

interface UseBlockInputBindingsProps {
  bConfig: Block.Item;
}

export interface BlockInputVar {
  id: string;
  name: string;
}

const useBlockInputBindings = (props: UseBlockInputBindingsProps) => {
  const { bConfig } = props;
  const { boardId } = useContext(BlockContext);
  const boards = useAppSelector((state) => state.board.boards);
  const actionsStorage = useAppSelector(
    (state) => state.eventAction.actionsStorage,
  );

  const boardIdFinal = useMemo(() => {
    if (boardId) return boardId;
    if (bConfig.boardId) return bConfig.boardId;
    const allBoards = boards || [];
    const found = allBoards.find((b) =>
      b.blocks?.some((w) => w.id === bConfig.id),
    );
    return found?.id;
  }, [boardId, boards, bConfig.boardId, bConfig.id]);

  const boardVariables = useBoardVariables(boardIdFinal);

  const toEItems = useMemo(() => {
    if (!boardIdFinal) return [];
    const items = actionsStorage?.[boardIdFinal] || [];
    return items.filter((item) => {
      return (
        item.boardId === boardIdFinal &&
        item.toBlockId === bConfig.id &&
        (item.type === "relate" || item.type === "filter")
      );
    });
  }, [actionsStorage, boardIdFinal, bConfig.id]);

  const inputVars = useMemo(() => {
    const vars: BlockInputVar[] = [];
    const varsSet = new Set<string>();

    if (boardIdFinal) {
      const currentBoard = boards?.find((b) => b.id === boardIdFinal);
      const allBlocks = currentBoard?.blocks || [];
      const sourceBlocks = new Map<string, Block.Item>();
      const blockPipelines = new Map<string, Block.Pipeline[]>();

      allBlocks.forEach((w) => {
        w.lines?.forEach((line) => {
          if (line.in.blockId === bConfig.id) {
            const sourceId = line.out.blockId;
            const sourceBlock = allBlocks.find((sw) => sw.id === sourceId);
            if (sourceBlock) {
              sourceBlocks.set(sourceId, sourceBlock);
              if (!blockPipelines.has(sourceId)) {
                blockPipelines.set(sourceId, []);
              }
              blockPipelines.get(sourceId)?.push(line);
            }
          }
        });
      });

      sourceBlocks.forEach((w) => {
        const lines = blockPipelines.get(w.id) || [];
        lines.forEach((line) => {
          const varName = line?.in?.dimension || line?.out?.dimension;
          if (varName && !varsSet.has(varName)) {
            varsSet.add(varName);
            vars.push({ id: varName, name: varName });
          }
        });
      });
    }

    Object.keys(boardVariables).forEach((name) => {
      if (!varsSet.has(name)) {
        varsSet.add(name);
        vars.push({ id: name, name });
      }
    });

    return vars;
  }, [bConfig.id, boardIdFinal, boards, boardVariables]);

  const inputValues = useMemo(() => {
    const vals: Record<string, unknown> = { ...boardVariables };

    if (toEItems && toEItems.length > 0) {
      toEItems.forEach((item) => {
        const params = item?.params;

        item.pipeLines?.forEach((line) => {
          const lineOut = line?.out;
          const lineIn = line?.in;
          const varKey = lineIn?.dimension || lineOut?.dimension;

          if (!lineOut || !varKey) return;

          if (lineOut.dimension) {
            if (params) {
              let value: unknown;
              if (lineOut.dimension === "[value]") {
                value = params.mValue;
              } else {
                const dimension = params.dimensions?.find(
                  (d) => d.dsColId === lineOut.dimension,
                );
                value = dimension?.value;
              }
              vals[varKey] = value;
            }
          }
        });
      });
    }
    return vals;
  }, [toEItems, boardVariables]);

  return { inputVars, inputValues };
};

export default useBlockInputBindings;
