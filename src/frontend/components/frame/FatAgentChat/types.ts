import type { Descendant } from "slate";

// Reference type categories shown as chips in the chat input
export type ChatRefType =
  | "bookFile"
  | "block"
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
  blockId?: string;
  blockType?: string;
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

// Initial empty document
export const emptyInputDoc = (): Descendant[] => [
  { type: "paragraph", children: [{ text: "" }] } as ChatParagraphElement,
];

// Is a node a paragraph element
export const isParagraph = (n: unknown): n is ChatParagraphElement => {
  return (
    typeof n === "object" &&
    n !== null &&
    (n as { type?: string }).type === "paragraph"
  );
};

// Is a node a ref element
export const isRefElement = (n: unknown): n is ChatRefElement => {
  return (
    typeof n === "object" &&
    n !== null &&
    (n as { type?: string }).type === "ref"
  );
};

// Walk a Slate document and extract plain text and the list of references
export const serializeInputDoc = (
  doc: Descendant[],
): { text: string; refs: ChatRef[] } => {
  const refs: ChatRef[] = [];
  const lines: string[] = [];

  const serializeChildren = (children: Descendant[]): string => {
    let out = "";
    for (const child of children) {
      if (isRefElement(child)) {
        refs.push(child.data);
        out += `@${child.data.label}`;
      } else if (
        typeof child === "object" &&
        child !== null &&
        "text" in child
      ) {
        out += (child as { text: string }).text;
      } else if (
        typeof child === "object" &&
        child !== null &&
        "children" in child
      ) {
        out += serializeChildren(
          (child as { children: Descendant[] }).children,
        );
      }
    }
    return out;
  };

  for (const node of doc) {
    if (isParagraph(node)) {
      lines.push(serializeChildren(node.children));
    } else if (isRefElement(node)) {
      refs.push(node.data);
      lines.push(`@${node.data.label}`);
    } else if (
      typeof node === "object" &&
      node !== null &&
      "children" in node
    ) {
      lines.push(
        serializeChildren((node as { children: Descendant[] }).children),
      );
    }
  }

  return { text: lines.join("\n").trim(), refs };
};
