import React from "react";
import styles from "./EndNode.less";
import { InputTags, OutputTags } from "../base";

interface EndNodeProps {
  node?: LogicFlow.Node;
  i18n?: I18nFn;
}

const EndNode = (props: EndNodeProps) => {
  const { node, i18n } = props;
  const title = i18n
    ? i18n.text("block.flow.node.end.outVars")
    : undefined;
  return (
    <div className={styles.container}>
      <InputTags inParams={node?.inParams} title={title} />
    </div>
  );
};

export default EndNode;
