namespace Blocksboard {
  // 页面详情
  export interface Item extends FatNode.Node {
    // 页面类型
    type: Type;
    // 名称
    name: string;
    // 版本
    version: string;
    // 创建时间
    createTime: string;
    // 更新时间
    lastUpdatedTime: string;
    // 组件rowHeight
    rowHeight: number;
    // 列分割格
    clos: number;
  }

  // 页面类型
  export enum Type {
    Dashboard = "dashboard",
    Page = "page",
    // 系统页面 配置，新手指引等  只有管理员能编辑
    System = "System",
  }

  // 页面详情
  export interface Details extends Item {
    // 块列表
    blocks: Block.Item[];
  }

  // 从外部拖拽的组件
  export interface OutDroppingBlock {
    type: BlockTypeEnum;
    subType?: string;
    name?: string;
    sourceType?: "file";
    sourceBoardId?: string;
    i: string;
    w: number;
    h: number;
  }

  export interface BlockConnection extends Block.LinkLine {
    from: string;
    to: string;
  }

  // 块单项
  export interface BlockItem extends Block.Item {}
}
