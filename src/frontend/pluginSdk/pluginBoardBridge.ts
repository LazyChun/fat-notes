import type { PluginBlockBoxBoardApi } from "./types";

const pluginBoardApiMap = new Map<string, PluginBlockBoxBoardApi<Block.Item>>();

export function registerPluginBoardApi(
  boardId: string,
  boardApi: PluginBlockBoxBoardApi<Block.Item>,
): () => void {
  if (!boardId) {
    return () => undefined;
  }
  pluginBoardApiMap.set(boardId, boardApi);
  return () => {
    if (pluginBoardApiMap.get(boardId) === boardApi) {
      pluginBoardApiMap.delete(boardId);
    }
  };
}

export function getPluginBoardApi(boardId?: string) {
  if (!boardId) {
    return undefined;
  }
  return pluginBoardApiMap.get(boardId);
}
