import React from "react";
import styles from "./ListVarNodeEdit.less";
import { TopNList, ListSort, IndexN, FilterConditions } from "./components";
import { VarsInputs, VarsOutputs, BlockLine } from "../base";
import { useFlowNode } from "hooks";

const ListVarNodeEdit = () => {
  const { preNodes, onUpdateNode, vars, node } =
    useFlowNode<LogicFlow.ListVarNode>();
  return (
    <div className={styles.container}>
      <VarsInputs
        varDeletable={false}
        varAddable={false}
        defaultExpand={true}
        preNodes={preNodes}
        nodeInfo={node}
        dataTypesRequired={[
          "arrString",
          "arrNumber",
          "arrBoolean",
          "arrTime",
          "arrObject",
        ]}
      />
      <BlockLine />
      <FilterConditions />
      <BlockLine />
      <IndexN />
      <BlockLine />
      <TopNList />
      <BlockLine />
      <ListSort />
      <BlockLine />
      <VarsOutputs
        defaultExpand={true}
        createOutParamsByInParams={false}
        nodeInfo={node}
      />
    </div>
  );
};

export default ListVarNodeEdit;
