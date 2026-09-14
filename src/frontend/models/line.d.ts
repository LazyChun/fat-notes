// 数据流
namespace Line {
  export interface Pipe {
    // 开始点
    start: FatNode.Node;
    // 结束点
    end: FatNode.Node;
    //配置输入输出 in out matches
    matches: Match[];
    // 传输行为目的
    action: Action;
  }

  export type Action = "create" | "update" | "filter" | "";

  // 输出输入流对接匹配
  export interface Match {
    outId: string;
    inIds: string[];
  }
}
