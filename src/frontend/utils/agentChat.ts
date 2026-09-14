/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:22:40
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:22:40
 */
import type { Descendant } from "slate";

// Custom event name used to request chip insertion into the active chat input
export const CHAT_INPUT_ADD_REF_EVENT = "chat-input-add-ref";

// Initial empty document
const emptyInputDoc = (): Descendant[] => [
  {
    type: "paragraph",
    children: [{ text: "" }],
  } as AgentChat.ChatParagraphElement,
];

// Is a node a paragraph element
const isParagraph = (n: unknown): n is AgentChat.ChatParagraphElement => {
  return (
    typeof n === "object" &&
    n !== null &&
    (n as { type?: string }).type === "paragraph"
  );
};

// Is a node a ref element
const isRefElement = (n: unknown): n is AgentChat.ChatRefElement => {
  return (
    typeof n === "object" &&
    n !== null &&
    (n as { type?: string }).type === "ref"
  );
};

// Walk a Slate document and extract plain text and the list of references
const serializeInputDoc = (
  doc: Descendant[],
): { text: string; refs: AgentChat.ChatRef[] } => {
  const refs: AgentChat.ChatRef[] = [];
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

export default { emptyInputDoc, isParagraph, isRefElement, serializeInputDoc };
