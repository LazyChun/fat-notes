namespace Agent {
  export interface ChatRefInfo {
    id: string;
    type: "bookFile" | "block" | "skillFile" | "mcpToolFile" | "outputLog";
    label: string;
    bookId?: string;
    boardId?: string;
    blockId?: string;
    skillId?: string;
    toolId?: string;
    relPath?: string;
    lineRange?: [number, number];
  }
  export interface ChatMessage {
    id: string;
    role: "user" | "assistant";
    content: string;
    loading?: boolean;
    error?: string;
    images?: ChatImage[];
    thinkingSteps?: ThinkingStep[];
    refs?: ChatRefInfo[];
  }
  export interface ChatImage {
    cacheKey: string;
    ext: string;
  }
  export interface ThinkingStep {
    type: "thinking" | "tool_call" | "tool_result";
    content?: string;
    toolCalls?: any[];
    toolResults?: any[];
    iteration?: number;
  }
}
