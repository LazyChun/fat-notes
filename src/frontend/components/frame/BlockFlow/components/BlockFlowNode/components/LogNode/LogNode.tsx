import React from "react";
import styles from "./LogNode.less";
import { InputTags } from "../base";
import { LogContent } from "./components";

interface LogNodeProps {
  node?: LogicFlow.LogNode;
}

const LogNode = (props: LogNodeProps) => {
  const { node } = props;
  return (
    <div className={styles.container}>
      <InputTags inParams={node?.inParams} />
      <LogContent content={node?.logContent} />
    </div>
  );
};

export default LogNode;
