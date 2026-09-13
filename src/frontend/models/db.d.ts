namespace Db {
  // 数据源信息列表
  export interface DbSourceItem {
    id: string;
    // 是否是当前页面私有的数据源  为true时，数据源只在当前页面有效
    pagePrivate?: boolean;
    // 数据库id
    dbId: string;
    // 数据源名称
    name: string;
    // 数据源表
    tables: DbsTable[];
    // 所属块路径 就两个[boardId,blockId]
    blockPath?: string[];
    // 是否将数据保存在git
    storeInGit?: boolean;
    // 数据存储路径 默认为当前书籍目录下的dbs目录
    storePath?: string;
  }

  // 数据源表
  export interface DbsTable {
    id: string;
    // 指标实体名称
    name: string;
    // 数据表id
    dbTableId: string;
    // 是否是私有table  如果是自己创建的,则默认为私有的 私有的table其他卡片无法使用
    // 如果是私有table 删除数据源时也删除dbTable
    // 数据源组件克隆后，自动变成非私有 false
    privateDbTable?: boolean;
    // 数据列
    columns?: DbsColumn[];
  }

  // 数据源维度
  export interface DbsColumn {
    id: string;
    // 维度名称
    name: string;
    // 数据列id
    dbColumnId: string;
    // 数据源实体
    dsEntity?: DsColumnEntity;
    // 字段类型  metric-指标字段  dimension-维度字段 time-时间序列
    colType?: "metric" | "dimension" | "time" | string;
    // 指标单位
    unit?: string;
    // 指标默认小数位数
    precision?: number;
  }

  export interface DsColumnEntity {
    dsId: string;
    dsTableId: string;
    // 实体展示字段
    displayDsCol?: string;
  }

  // 数据类型
  export type DataType =
    | "number"
    | "string"
    | "boolean"
    | "date"
    | "entity" // 实体表类型
    | "tags" // 标签类型
    | string;

  export interface DbItem {
    // 数据库id
    id: string;
    // 数据库类型
    dbType: Block.DbType;
    // 数据库名称 不可重复
    name: string;
    // 数据库是否可用
    enable: boolean;

    /** mysql等数据库会用到的一些设置 */
    // 数据库端口
    dbPort?: string;
    // 数据库ip
    dbIp?: string;
    // 数据库用户
    dbUsername?: string;
    // 数据库登录密码
    dbPassword?: string;

    // sqlite3数据库id  用来组成sqlite3 path
    sqlite3Id?: string;
    // 是否保持在Git中 只在类型为fatsql时才生效
    storeInGit?: boolean;

    // 数据表
    tables: DbTable[];
  }

  export interface DbTable {
    // tableId
    id: string;
    // mysql等数据表的底名
    tableName?: string;
    // 数据列
    columns?: DbColumn[];
    // 在数据库管理中，隐藏不展示的列的id
    dbHiddenColumns?: string[];
    // 下拉查询展示的列id
    optionDisplayCols?: string[];
  }

  // 数据库维度
  export interface DbColumn {
    id: string;
    // 维度名称
    name: string;
    // 是否自动生成
    autoCreate?: boolean;
    // 原始数据类型
    originalDataType?: string;
    // 数据类型
    dataType: DataType;
    // 是否是必填  如果必填项用户不填就随机生成一个
    required?: boolean;
    // 指向的数据实体  如果dataType是标签，则以 | 分割
    entity?: DbColumnEntity;
    // 是否是主键
    primary?: boolean;
  }

  // 数据实体
  export interface DbColumnEntity {
    // 数据库id
    dbId: string;
    // 表id
    dbTableId: string;
    // 对应实体的字段 默认为ID
    targetCol: string;
    // 实体展示的字段
    displayCol: string;
  }

  export interface AddDbColumn extends DbColumn {
    dbTableId: string;
    dbId: string;
  }

  export interface DeleteDbColumn {
    dbTableId: string;
    dbId: string;
    id: string;
  }

  export interface DbItemTreeNode extends FatNode.DataNode {
    children: FatNode.DataNode[];
  }

  export interface DbRow {
    [key: string]: string | number | boolean | null | undefined;
  }

  // 输入声明
  export interface In {
    id: string;
    // tableId
    tId: string;
    // 维度id
    cId: string;
  }

  // 输出声明
  export interface Out {
    id: string;
    // tableId
    tId: string;
    // 维度id
    cId: string;
    // 行id
    rId: string;
  }
}
