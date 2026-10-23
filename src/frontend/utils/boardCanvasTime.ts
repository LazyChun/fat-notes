export interface BoardCanvasTime {
  startTime: string;
  endTime: string;
  relativeTime: string;
}

const times = new Map<string, BoardCanvasTime>();

// 记住各仪表盘当前的时间范围，单击新建卡片时带进配置抽屉 - AgentCode
export const setBoardCanvasTime = (boardId: string, time: BoardCanvasTime) => {
  if (!boardId) {
    return;
  }
  times.set(boardId, time);
};

export const getBoardCanvasTime = (boardId: string) => {
  return times.get(boardId);
};
