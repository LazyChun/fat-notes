/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:14:51
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-14 17:18:15
 */
namespace AgentChat {
  // Reference type categories shown as chips in the chat input
  export type ChatRefType =
    | "bookFile"
    | "widget"
    | "skillFile"
    | "mcpToolFile"
    | "outputLog";

  // Structured metadata describing a single reference chip
  export interface ChatRef {
    id: string;
    type: ChatRefType;
    label: string;
    // type-specific (all optional; populate what applies):
    bookId?: string;
    boardId?: string;
    widgetId?: string;
    widgetType?: string;
    skillId?: string;
    toolId?: string;
    relPath?: string;
    lineRange?: [number, number];
    // Raw text payload (used by text-only refs such as "outputLog").
    content?: string;
  }

  // Custom event name used to request chip insertion into the active chat input
  export const CHAT_INPUT_ADD_REF_EVENT = "chat-input-add-ref";

  // Slate inline void element representing a reference chip
  export interface ChatRefElement {
    type: "ref";
    data: ChatRef;
    children: [{ text: "" }];
  }

  // A plain paragraph element
  export interface ChatParagraphElement {
    type: "paragraph";
    children: Descendant[];
  }

  export type ChatInputElement = ChatParagraphElement | ChatRefElement;
}
