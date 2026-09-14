namespace WorkFrame {
  // 分隔Panel
  export interface SplitPanel {
    // 分割面板id
    id: string;
    // 激活的tabId
    activeTabId: string;
    // 组件页面tabs
    tabs: Page[];
    // 宽度占比
    widthRatio: number;
  }

  // 页面
  export interface Page {
    // 页面id
    id: string;
    // 组件盘id
    boardId: string;
    preview?: boolean;
  }
}
