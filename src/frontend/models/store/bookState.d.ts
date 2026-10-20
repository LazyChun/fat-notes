namespace BookState {
  export interface Value {
    // 目录
    catalogs: Book.Catalog[];
    // 数据信息
    pageInfos: Book.PageInfo[];

    /****conf****** */
    // 激活的目录key
    activeCatalog: string;
    // 展开的目录
    expandedCatalogs: Key[];
    // 文件栏是否展开
    filesDirectoryExpandedKeys: (string | number)[];

    // 目录配置是否改变
    confChanged: boolean;

    // 目录加载状态
    catalogsLoading: boolean;

    // 重命名目录
    renamingCatalog: string;

    // 创建源
    creatingOriginalCatalog: string;

    catalogsLoadVersion: number;
    skipAutoScrollVersion: number;
    skipAutoScrollRequestId: string;

    // 当前工作区里的笔记本
    books: string[];
    // 正在打开的笔记本
    currentBook: string;
    // 正在切换或新建笔记本
    bookSwitching: boolean;
    // 笔记本管理抽屉
    showManageDrawer: boolean;
  }
}
