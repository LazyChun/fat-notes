namespace Book {
  // 目录声明
  type CatalogType = Omit<Catalog, keyof FatNode.TreeNode>;

  // 书籍目录
  export interface Catalog extends FatNode.TreeNode<Catalog> {
    name: string;
  }

  // 目录树节点
  export interface CatalogTreeNode extends Catalog, FatNode.DataNode {}

  // 页面信息
  export interface PageInfo extends FatNode.Node {
    name: string;
  }

  // 目录移动信息
  export interface CatalogMoveInfo {
    // 原始目录id
    originalId: string;
    // 目标目录id
    targetId: string;
    // 是否是平级移动
    dropToGap: boolean;
    // 移动释放位置
    dropPostion: number;
  }
}
