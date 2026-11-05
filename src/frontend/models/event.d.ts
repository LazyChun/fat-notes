namespace EventActionState {
  export interface Value {
    actionsStorage: EventAction.ActionsStorage;
  }
}

namespace EventAction {
  export interface ActionsStorage {
    [key: string]: EventItem[];
  }

  export interface EventItem {
    // 事件单项id
    id: string;
    // 仪表id
    boardId: str;
    // 类型 relate-联动 drill-下钻
    type: "relate" | "drill" | string;
    // 发出组件
    fromBlockId: string;
    // 接收组件
    toBlockId: string;
    // 事件id
    actionId: string;
    // 携带参数
    params: Action.ActionData;
    // 控制线
    pipeLines?: Block.Pipeline[];
  }

  export interface PluginLogEntry {
    id: number;
    pluginId: string;
    level: "trace" | "debug" | "info" | "warning" | "error";
    source: string;
    message: string;
    timestamp: number;
  }

  export interface FrontMessage {
    // 消息类型 blockEvent-组件事件 alertEvent-告警类型 refreshResource-通知前端刷新资源 pluginLog-插件日志 flowEvent-定时调度flow节点事件
    type:
      | "blockEvent"
      | "alertEvent"
      | "routeEvent"
      | "refreshResource"
      | "pluginLog"
      | "flowEvent";
    // 消息发送时间
    time?: string;
    // 消息单项
    items?: EventItem[];
    // refreshResource 消息携带的资源 key 列表，如 refresh_catalogs
    keys?: string[];
    // refresh_board 时要重新加载的文件 id
    boardId?: string;
    // pluginLog 消息携带的单条日志
    entry?: PluginLogEntry;
  }
}
