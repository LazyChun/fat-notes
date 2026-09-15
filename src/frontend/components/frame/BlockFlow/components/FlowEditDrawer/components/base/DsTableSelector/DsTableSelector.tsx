import React, { useMemo } from "react";
import styles from "./DsTableSelector.less";
import { Cascader } from "antd";
import { useFlowNode, useI18n, useDbs } from "hooks";
import { FlowCollapse } from "../";

interface DsTableSelectorProps {
  node: LogicFlow.DsBasicNode;
  onSelect?: (dsId: string, dsTableId: string) => void;
}

const DsTableSelector = (props: DsTableSelectorProps) => {
  const { node, onSelect } = props;
  const i18n = useI18n();
  const { dsItems } = useDbs();
  const { onUpdateNode } = useFlowNode<LogicFlow.DsBasicNode>();
  const value = useMemo(() => {
    if (node.dsId && node.dsTableId) {
      return [node.dsId, node.dsTableId];
    }
    return undefined;
  }, [node]);
  const options = useMemo(() => {
    return dsItems.map((dsItem) => {
      return {
        value: dsItem.id,
        label: dsItem.name,
        children: dsItem.tables?.map((t) => {
          return { value: t.id, label: t.name };
        }),
      };
    });
  }, [dsItems]);

  const handleSelectDsTable = (values: string[]) => {
    if (values.length > 1) {
      if (onSelect) {
        onSelect(values[0], values[1]);
      } else {
        const newNode = { ...node, dsId: values[0], dsTableId: values[1] };
        onUpdateNode(newNode);
      }
    }
  };
  return (
    <FlowCollapse title={i18n.text("block.flow.node.ds.table.title")}>
      <Cascader
        value={value}
        options={options}
        className={styles.container}
        size={"small"}
        allowClear={false}
        onChange={handleSelectDsTable}
        placeholder={i18n.text("block.flow.node.ds.table.placeholder")}
      />
    </FlowCollapse>
  );
};

export default DsTableSelector;
