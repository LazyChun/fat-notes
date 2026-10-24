/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:41:56
 * @Last Modified by: zhangchun
 * @Last Modified time: 2026-09-15 23:47:22
 */
import { useContext, useMemo } from "react";
import { BlockContext } from "contexts";
import { useAppSelector } from "reducers/store";
import { useRawBoardVariables } from "./useBoardVariables";
import {
  collectSystemVariableValues,
  toSystemMentionVars,
} from "@/utils/boardVariable";

interface UseBlockInputBindingsProps {
  bConfig: Block.Item;
}

// 文本等卡片的入参变量名。[value] 是占位，实际变量名用 value
const relateInVarName = (dimension?: string) => {
  const name = String(dimension || "").trim();
  if (!name || name === "[value]") return "value";
  if (name.startsWith("[") && name.endsWith("]")) return "";
  return name;
};

export interface BlockInputVar {
  id: string;
  name: string;
  // 系统变量。提示里排在其他变量下面，并单独标记
  system?: boolean;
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

  const boardVariables = useRawBoardVariables(boardIdFinal);
  const systemVariables = useAppSelector(
    (state) => state.systemData.variables,
  );
  const systemValues = useMemo(
    () => collectSystemVariableValues(systemVariables),
    [systemVariables],
  );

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
          const link = w.linkLines?.find((item) => item.id === line.linkLineId);
          const targetId = link?.toId || line.in.blockId;
          if (targetId === bConfig.id) {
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
          const varName =
            relateInVarName(line?.in?.dimension) ||
            relateInVarName(line?.out?.dimension);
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

    toSystemMentionVars(systemVariables, varsSet).forEach((item) => {
      varsSet.add(item.name);
      vars.push({ id: item.id, name: item.name, system: true });
    });

    return vars;
  }, [bConfig.id, boardIdFinal, boards, boardVariables, systemVariables]);

  const inputValues = useMemo(() => {
    const reservedNames = new Set(
      inputVars.filter((item) => !item.system).map((item) => item.name),
    );
    const vals: Record<string, unknown> = { ...boardVariables };
    // 同名时卡片变量和关联维度优先，系统变量只补还没被占用的名字
    Object.entries(systemValues).forEach(([name, value]) => {
      if (reservedNames.has(name)) {
        return;
      }
      if (!Object.prototype.hasOwnProperty.call(vals, name)) {
        vals[name] = value;
      }
    });

    if (toEItems && toEItems.length > 0) {
      toEItems.forEach((item) => {
        const params = item?.params;

        item.pipeLines?.forEach((line) => {
          const lineOut = line?.out;
          const lineIn = line?.in;
          const varKey =
            relateInVarName(lineIn?.dimension) ||
            relateInVarName(lineOut?.dimension);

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
  }, [toEItems, boardVariables, systemValues, inputVars]);

  return { inputVars, inputValues };
};

export default useBlockInputBindings;
