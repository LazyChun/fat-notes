/**
 * 富文本节点 Drawer 编辑面板（唯一编辑入口）
 *
 * @author AgentCode
 * @date 2026-07-28
 */
import React, { useMemo, useRef } from "react";
import { Descendant } from "slate";
import { FatRichTextEditor } from "components";
import { useFlowNode, useI18n } from "hooks";
import { FlowCollapse, FrameStyleEdit, BlockLine } from "../base";
import styles from "./RichTextNodeEdit.less";

interface RichTextNodeEditProps {}

const DEFAULT_VALUE: Descendant[] = [
  {
    type: "paragraph",
    children: [{ text: "" }],
  },
] as unknown as Descendant[];

// 深拷贝富文本，避免多个 Slate 实例共享节点对象导致 path 报错 - AgentCode
const cloneDescendants = (value: Descendant[]): Descendant[] =>
  JSON.parse(JSON.stringify(value)) as Descendant[];

// 解析抽屉侧富文本内容 - AgentCode
const parseContent = (tNode?: LogicFlow.RichTextNode): Descendant[] => {
  if (Array.isArray(tNode?.content) && tNode.content.length > 0) {
    return cloneDescendants(tNode.content as unknown as Descendant[]);
  }
  if (tNode?.text) {
    try {
      const parsed = JSON.parse(tNode.text);
      if (Array.isArray(parsed)) {
        return cloneDescendants(parsed as unknown as Descendant[]);
      }
    } catch {
      // fallthrough - AgentCode
    }
  }
  return cloneDescendants(DEFAULT_VALUE);
};

const RichTextNodeEdit: React.FC<RichTextNodeEditProps> = () => {
  const { node, onUpdateNode } = useFlowNode<LogicFlow.RichTextNode>();
  const i18n = useI18n();
  const tNode = node;
  const nodeRef = useRef(tNode);
  nodeRef.current = tNode;

  // 仅随节点 id 变化重置初始值；编辑中不回灌 props，避免干扰 Slate - AgentCode
  const nodeId = tNode?.id;
  const initialValue = useMemo(
    () => parseContent(tNode),
    // 切换节点时才重置编辑器初始值 - AgentCode
    [nodeId],
  );

  // 持久化时深拷贝，供画布预览使用独立对象树 - AgentCode
  const handleChange = (value: Descendant[]) => {
    const latest = nodeRef.current;
    onUpdateNode({
      ...latest,
      content: cloneDescendants(value) as unknown as unknown[],
    } as LogicFlow.RichTextNode);
  };

  return (
    <div className={styles.container}>
      <FlowCollapse
        title={i18n.text("block.flow.node.richText.content")}
        defaultExpand
      >
        <FatRichTextEditor
          key={`drawer_editor_${tNode?.id ?? "richText"}`}
          value={initialValue}
          onChange={handleChange}
          showToolbar
          floatingToolbar={false}
          stopMouseDownPropagation={false}
          placeholder={i18n.text("block.richText.placeholder")}
          editorClassName={styles.editor}
        />
      </FlowCollapse>
      <BlockLine />
      <FrameStyleEdit<LogicFlow.RichTextNode> showBgColor />
    </div>
  );
};

export default RichTextNodeEdit;
