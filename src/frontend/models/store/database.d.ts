namespace DatabaseState {
  export interface Value {
    // 数据库列表加载状态
    loading: boolean;
    // 数据列表
    items: Db.DbItem[];
    // 编辑的item
    editItem?: Db.DbItem;
    // 打开的数据库
    expandedDbKeys: string[];
    // 激活的key
    activeDbKey?: string;
    // 编辑的table
    editTable?: EditTable;
  }

  export interface EditTable extends Db.DbTable {
    dbId: string;
  }

  export interface RowsVale {
    // 数据列
    rows: Db.DbRow[];
    // 数据总数
    total: number;
    pagination: Query.Pagination;
    // 过滤条件
    filterItems: Filter.Item[];
    // 批量操作选中的key
    selectedKeys: React.Key[];
  }
}
