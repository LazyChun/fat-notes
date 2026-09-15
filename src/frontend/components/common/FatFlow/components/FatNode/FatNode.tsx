import React, { useCallback } from "react";
import { Node as X6Node } from "@antv/x6";
import { FatNodeFrame, FatNodeHeader, FatNodeContent } from "./components";
import styles from "./FatNode.less";
import { Provider } from "react-redux";
import store from "reducers/store";

interface FatNodeProps {
  node: X6Node;
}

const FatNode = (props: FatNodeProps) => {
  const { node } = props;
  const data = node.getData();
  const {
    nodeInfo,
    renderNodeContent,
    onAddNode,
    onDeleteNode,
    onUpdateNodeName,
    onUpdateNodePos,
    getGraphPos,
    flowStyleConf,
    i18n,
    isRunning,
    onShowLog,
    runResult,
    onDotPosUpdate,
  } = data;

  const handleResize = useCallback(
    (w: number, h: number) => {
      onUpdateNodePos?.(nodeInfo.id, nodeInfo.x, nodeInfo.y, w, h);
    },
    [nodeInfo.id, nodeInfo.x, nodeInfo.y, onUpdateNodePos],
  );

  return (
    <Provider store={store}>
      <FatNodeFrame
        flowStyleConf={flowStyleConf}
        nodeInfo={nodeInfo}
        onAddNode={onAddNode}
        getGraphPos={getGraphPos}
        clazzName={styles.fatNode}
        onResize={handleResize}
        isRunning={isRunning}
        onDotPosUpdate={onDotPosUpdate}
      >
        {nodeInfo.hideTitle ? null : (
          <FatNodeHeader
            nodeInfo={nodeInfo}
            i18n={i18n}
            flowStyleConf={flowStyleConf}
            actionsClazzName={styles.headerActions}
            onDeleteNode={onDeleteNode}
            onUpdateNodeName={onUpdateNodeName}
            isRunning={isRunning}
            onShowLog={onShowLog}
            runResult={runResult}
          />
        )}
        <FatNodeContent
          renderNodeContent={renderNodeContent}
          nodeInfo={nodeInfo}
          onUpdateNodePos={onUpdateNodePos}
          i18n={i18n}
        />
      </FatNodeFrame>
    </Provider>
  );
};

export default FatNode;
