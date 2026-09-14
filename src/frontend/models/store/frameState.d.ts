namespace FrameState {
  export enum WinStatus {
    // 最大化
    Max = "maximize",
    // 最小化
    Min = "minimize",
    // 正常窗口
    Restore = "restore",
  }
  export interface Value extends WorkFrameState.Value {
    // 窗口状态
    winStatus: WinStatus;
    // 激活的菜单
    activityMenuKey: string;
    // 激活的头部菜单Id
    activeHeaderMenuId: string;
    // 拖拽方向
    resizeDirection: string;

    //*****布局配置*/
    // 展示主菜单栏
    layoutShowPrimarySidebar: boolean;
    // 展示次菜单栏
    layoutShowSecondarySidebar: boolean;
    // 展示Panel
    layoutShowPanelSidebar: boolean;
    // 展示activityBar
    layoutShowActivityBar: boolean;
    // 展示statusBar
    layoutShowStatusBar: boolean;

    // 左布局
    layoutLeft: boolean;

    // panel布局
    layoutPanel: LayoutPanel;

    // 是否全屏
    layoutFullScreen: boolean;

    // 聊天是否放大
    chatZoomedIn: boolean;

    // Panel是否最大化
    panelMaximized: boolean;

    // Panel激活的tab id
    activePanelTabId: string;

    // 布局是否已初始化
    layoutInited: boolean;

    // 布局size
    primarySidebarSize: number;
    secondarySidebarSize: number;
    panelSize: number;

    menus: Menu[];

    // ActivityBar 隐藏的菜单keys
    hiddenActivityBarMenus: string[];
    // ActivityBar 菜单排序
    activityBarMenuOrder: string[];
  }

  export interface Menu {
    id: string;
    name: string;
    // Locale-specific names for plugins (direct translated text)
    nameCn?: string;
    nameEn?: string;
    items: MenuItem[];
    sortingWeight: number;
  }

  type MenuItemTye = "divider" | "item" | "group" | "submenu";

  type LayoutPanel = "left" | "right" | "center" | "justify";
  export interface MenuItem {
    name?: string;
    // Locale-specific names for plugins (direct translated text)
    nameCn?: string;
    nameEn?: string;
    type: MenuItemTye;
    sortingWeight: number;
    // 描述提示灯
    description?: string;
    // 行为
    action?: string;
    // 行为参数（如切换工作区时传入目标路径）
    params?: object;
    items?: MenuItem[];
  }
}
