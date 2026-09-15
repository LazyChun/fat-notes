/**
 * 流程富文本节点：画布只读预览（非 Slate），编辑统一在右侧 Drawer
 *
 * @author AgentCode
 * @date 2026-07-28
 */
import React, { useMemo } from "react";
import { Descendant } from "slate";
import { useBoxFrameStyle } from "hooks";
import styles from "./RichTextNode.less";

interface RichTextNodeProps {
  node: LogicFlow.RichTextNode;
  i18n: I18nFn;
  onUpdateNode?: (node: LogicFlow.Node) => void;
}

interface PreviewLeaf {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  code?: boolean;
  color?: string;
}

interface PreviewBlock {
  type?: string;
  children: PreviewLeaf[];
}

const DEFAULT_VALUE: Descendant[] = [
  {
    type: "paragraph",
    children: [{ text: "" }],
  },
] as unknown as Descendant[];

// 解析节点富文本内容 - AgentCode
const parseContent = (node: LogicFlow.RichTextNode): Descendant[] => {
  if (Array.isArray(node.content) && node.content.length > 0) {
    return node.content as unknown as Descendant[];
  }
  if (node.text) {
    try {
      const parsed = JSON.parse(node.text);
      if (Array.isArray(parsed)) {
        return parsed as unknown as Descendant[];
      }
    } catch {
      // fallthrough to default - AgentCode
    }
  }
  return DEFAULT_VALUE;
};

// 判断富文本是否为空 - AgentCode
const isContentEmpty = (content: Descendant[]): boolean => {
  if (!content.length) return true;
  return content.every((block) => {
    const children = (block as PreviewBlock).children;
    if (!Array.isArray(children) || children.length === 0) return true;
    return children.every((c) => !c?.text);
  });
};

// 渲染单个文本叶子（只读预览，不走 Slate） - AgentCode
const renderLeaf = (leaf: PreviewLeaf, index: number) => {
  let el: React.ReactNode = leaf.text || "";
  if (leaf.code) el = <code>{el}</code>;
  if (leaf.underline) el = <u>{el}</u>;
  if (leaf.italic) el = <em>{el}</em>;
  if (leaf.bold) el = <strong>{el}</strong>;
  return (
    <span key={index} style={leaf.color ? { color: leaf.color } : undefined}>
      {el}
    </span>
  );
};

// 渲染块级预览 - AgentCode
const renderBlock = (block: PreviewBlock, index: number) => {
  const kids = (block.children || []).map(renderLeaf);
  const type = block.type || "paragraph";
  if (type === "heading-one") return <h1 key={index}>{kids}</h1>;
  if (type === "heading-two") return <h2 key={index}>{kids}</h2>;
  if (type === "block-quote")
    return <blockquote key={index}>{kids}</blockquote>;
  if (type === "bulleted-list") return <ul key={index}><li>{kids}</li></ul>;
  if (type === "numbered-list") return <ol key={index}><li>{kids}</li></ol>;
  if (type === "list-item") return <li key={index}>{kids}</li>;
  return <p key={index}>{kids}</p>;
};

const RichTextNode: React.FC<RichTextNodeProps> = (props) => {
  const { node, i18n } = props;

  const content = useMemo(() => parseContent(node), [node.content, node.text]);
  const empty = isContentEmpty(content);

  const { bShadow, borderColorWidth, borderRadius, paddingStyle } =
    useBoxFrameStyle({
      boxStyleConf: {
        boxShadow: node.shadow,
        showShadow: node.showShadow,
        radius: node.radius || {},
        border: node.border || [],
        padding: node.padding || {},
      },
      defaultPadding: [0, 0, 0, 0],
    });

  return (
    <div
      className={styles.container}
      style={{
        background: node.bgColor || "#ffffff",
        boxShadow: bShadow,
        ...borderColorWidth,
        ...borderRadius,
        ...paddingStyle,
      }}
    >
      {empty ? (
        <div className={styles.placeholder}>
          {i18n.text("block.flow.node.richText.placeholder")}
        </div>
      ) : (
        <div className={styles.preview}>
          {(content as unknown as PreviewBlock[]).map(renderBlock)}
        </div>
      )}
    </div>
  );
};

export default RichTextNode;
