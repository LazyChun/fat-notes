/*
 * @Author: lazychun
 * @Date: 2026-09-14 11:05:44
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 11:05:44
 */
enum WinStatus {
  // 最大化
  Max = "maximize",
  // 最小化
  Min = "minimize",
  // 正常窗口
  Restore = "restore",
}

// Active bar 菜单key
enum ActiveMenuType {
  // 文件
  Files = "files",
  // 搜索
  Search = "search",
  // 自定义
  Custom = "custom",
  // 市场
  Market = "market",
  // 数据库
  Database = "database",
  // AI配置
  AI = "ai",
  // 告警配置
  ALERT = "alert",
  // 用户
  USER = "user",
  // 扩展
  EXTENSION = "extension",
  // 设置
  SETTINGS = "settings",
  // 工具
  TOOLS = "tools",
  // 资源
  ASSET = "asset",
  // 运行
  RUN = "run",
}

export { WinStatus, ActiveMenuType };
