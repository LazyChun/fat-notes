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
  }
}
