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

// Plain text -> one paragraph. Newlines stay in the text node (Shift+Enter).
export const textToInputDoc = (text: string): Descendant[] => [
  {
    type: "paragraph",
    children: [{ text: text || "" }],
  } as ChatParagraphElement,
];

// Rebuild the input document from a sent message, turning `@label` back into chips.
export const contentToInputDoc = (
  content: string,
  refs?: ChatRef[],
): Descendant[] => {
  const text = content || "";
  const pending = (refs || [])
    .filter((ref) => ref.label)
    .sort((a, b) => b.label.length - a.label.length);
  if (!text || pending.length === 0) {
    return textToInputDoc(text);
  }

  const children: Descendant[] = [];
  let rest = text;
  while (rest.length > 0) {
    let match: { index: number; ref: ChatRef; token: string } | null = null;
    for (const ref of pending) {
      const token = `@${ref.label}`;
      const index = rest.indexOf(token);
      if (index < 0) continue;
      if (
        !match ||
        index < match.index ||
        (index === match.index && token.length > match.token.length)
      ) {
        match = { index, ref, token };
      }
    }
    if (!match) {
      children.push({ text: rest });
      break;
    }
    if (match.index > 0) {
      children.push({ text: rest.slice(0, match.index) });
    }
    children.push({
      type: "ref",
      data: match.ref,
      children: [{ text: "" }],
    } as ChatRefElement);
    const used = pending.indexOf(match.ref);
    if (used >= 0) pending.splice(used, 1);
    rest = rest.slice(match.index + match.token.length);
  }
  if (children.length === 0) {
    children.push({ text: "" });
  }
  return [
    {
      type: "paragraph",
      children,
    } as ChatParagraphElement,
  ];
};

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
