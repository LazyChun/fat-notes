import React, { useEffect } from "react";
import styles from "./QueryTextsEditor.less";
import { FlowCollapse } from "../../../base";
import { useFlowNode, useI18n } from "hooks";
import { QueryTextItem } from "./components";
import { Icon } from "components";
import { IconType } from "enums";
import { basic } from "utils";
import { useSafeState } from "ahooks";
import { isEmpty } from "lodash";

const QueryTextsEditor = () => {
  const { node, onUpdateNode, vars } = useFlowNode<LogicFlow.MemoryReadNode>();
  const i18n = useI18n();
  const [expand, setExpand] = useSafeState(!!node.queryTexts?.length);

  useEffect(() => {
    if (isEmpty(node.queryTexts)) {
      onUpdateNode({
        ...node,
        queryTexts: [
          {
            id: basic.uuid(),
            value: "",
          },
        ],
      });
    }
  }, [node.queryTexts?.length]);

  const handleAdd = () => {
    const newItem: LogicFlow.MemoryQueryText = {
      id: basic.uuid(),
      value: "",
    };
    onUpdateNode({
      ...node,
      queryTexts: [...(node.queryTexts || []), newItem],
    });
    setExpand(true);
  };

  const handleDelete = (itemId: string) => {
    if ((node.queryTexts || []).length <= 1) {
      return;
    }
    onUpdateNode({
      ...node,
      queryTexts: node.queryTexts?.filter((item) => item.id !== itemId) || [],
    });
  };

  const handleUpdate = (updatedItem: LogicFlow.MemoryQueryText) => {
    onUpdateNode({
      ...node,
      queryTexts:
        node.queryTexts?.map((item) =>
          item.id === updatedItem.id ? updatedItem : item,
        ) || [],
    });
  };

  return (
    <FlowCollapse
      defaultExpand={expand}
      title={i18n.text("block.flow.node.config.memoryRead.queryTexts.title")}
      suffix={<Icon size={20} button type={IconType.ADD} onClick={handleAdd} />}
    >
      <div className={styles.container}>
        {(node.queryTexts || []).map((item) => (
          <QueryTextItem
            key={item.id}
            item={item}
            vars={vars}
            canDelete={node.queryTexts?.length > 1}
            onDelete={handleDelete}
            onUpdate={handleUpdate}
          />
        ))}
      </div>
    </FlowCollapse>
  );
};

export default QueryTextsEditor;
