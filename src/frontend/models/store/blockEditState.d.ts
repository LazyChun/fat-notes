namespace BlockEditState {
  export interface Value {
    // 组件图表数据查询状态
    dataLoading: boolean;
    // 保存状态
    saveLoading: boolean;
    // 展示新增卡片面板
    showAddBlock: boolean;
    // 当前编辑中的组件
    currentBlock?: Block.Instance;
    // 新增卡片面板搜索文字
    addBlockSearchValue?: string;
    // 添加组件类型
    addType: string;
    addBlockContext?: {
      boardId: string;
      tabId: string;
    };
    // 属性搜索文章
    optionsSearchValue?: string;
    // 配置时间
    startTime?: string;
    endTime?: string;
    relativeTime?: string;
    refreshTime: number;
    // 卡片配置保存后的刷新标记 blockId -> 刷新时间
    blockRefreshKeys: { [blockId: string]: number };
  }
}

namespace BlockActionState {
  export interface Value {
    // 当前编辑中的组件
    currentBlock?: Block.Instance;
    // 事件列表
    actions?: Block.Action[];
    // 事件树节点
    actionTreeNodes?: BlockAction.ActionTreeNode[];
    // 组件图表数据查询状态
    dataLoading: boolean;
    // 保存状态
    saveLoading: boolean;
    // 当前选中的action或line ke
    selectedKey?: string;
    // 当前选中的事件
    selectedAction?: Block.Action;
    // 当前选中线
    selectedPipeline?: Block.Pipeline;
    searchValue?: string;
    // 菜单展开的key
    expandedKeys: string[];
    // 触发方式
    allTriggers: BlockAction.Trigger[];
  }
}

namespace BlockAction {
  export interface ActionTreeNode extends Block.Action, FatNode.DataNode {
    children: ActionTreeNode[];
  }

  export interface Trigger {
    blockType: string;
    trigger: string;
  }
}
