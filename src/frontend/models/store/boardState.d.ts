/*
 * @Author: lazychun
 * @Date: 2026-09-14 16:06:10
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-14 16:30:18
 */
namespace BoardState {
  export interface Value {
    // 文件加载状态
    loadingId: string;
    // 加载的boards
    boards: Blocksboard.Details[];
    // 连线map
    connectionsMap: { [boardId: string]: Blocksboard.BlockConnection[] };
    // 初始化加载
    initLoading: boolean;
    // 是否是编辑状态
    inEditTabs: string[];
    // 最近一次从服务端加载或保存后的文件内容指纹
    savedBoardSnapshots: { [boardId: string]: string };
    // 有未保存修改的文件
    dirtyBoardIds: string[];
    // 正在移动的卡片
    droppingBlock?: Blocksboard.OutDroppingBlock;
    // 刷新linkLines
    refreshLinkLines?: string;
    // 拖拽中的组件  boardId_blockId
    draggingBlockId?: string;
  }
}
