import React from "react";
import styles from "./HttpNode.less";
import { OutputTags } from "../base";
import { HttpReqUrl } from "./components";

interface HttpNodeProps {
  node?: LogicFlow.HttpNode;
}

const HttpNode = (props: HttpNodeProps) => {
  const { node } = props;
  return (
    <div className={styles.container}>
      <HttpReqUrl url={node?.reqUrl || ""} reqType={node?.reqType || ""} />
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default HttpNode;
