import React from "react";
import styles from "./HttpNodeEdit.less";
import { VarsInputs, BlockLine } from "../base";
import {
  ApiUrl,
  HttpAuth,
  HttpErrorIgnore,
  HttpOutput,
  HttpRetryTimes,
  HttpTimeout,
  RequestBody,
  RequestHeader,
  RequestParams,
} from "./components";
import { useFlowNode } from "hooks";

// http节点配置
const HttpNodeEdit = () => {
  const { preNodes, node: tNode } = useFlowNode<LogicFlow.HttpNode>();
  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={tNode} />
      <BlockLine />
      <ApiUrl />
      <BlockLine />
      <RequestParams />
      <BlockLine />
      <RequestHeader />
      <BlockLine />
      <HttpAuth />
      <BlockLine />
      <RequestBody />
      <BlockLine />
      <HttpTimeout />
      <BlockLine />
      <HttpRetryTimes />
      <BlockLine />
      <HttpOutput />
      <BlockLine />
      <HttpErrorIgnore />
    </div>
  );
};

export default HttpNodeEdit;
