namespace WorkFrameState {
  export interface Value {
    // 主激活面板
    activePanelId: string;
    // 分割的面板
    splitPanels: SplitPanel[];
  }

  // 分隔Panel
  export interface SplitPanel extends WorkFrame.SplitPanel {}

  // 页面
  export interface Page extends WorkFrame.Page {}
}
