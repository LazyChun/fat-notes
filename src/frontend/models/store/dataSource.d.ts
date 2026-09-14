namespace DSourceState {
  export interface Value {
    // 数据源加载状态
    loading: boolean;
    // 数据源列表
    sources: Db.DbSourceItem[];
  }
}
