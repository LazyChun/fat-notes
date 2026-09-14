/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:39:57
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 02:39:57
 */
import { useContext, useMemo } from "react";
import { FlowNodeContext, FlowNodePatch } from "contexts";
import { uniqBy } from "lodash";

const useFlowNode = <NodeType extends LogicFlow.Node>() => {
  const { flowConf, node, onUpdateNode, onUpdateNodes, externalPreNodes } =
    useContext(FlowNodeContext);
  const [nodes, lines, preNodes] = useMemo(() => {
    const { nodes = [], lines = [] } = flowConf || {};
    const eNode = nodes.find((item) => item.id === node?.id);
    // 递归获取所有前置节点
    const getAllPreNodes = (targetId: string) => {
      const result: any[] = [];
      const visited = new Set<string>();
      const queue = [targetId];
      while (queue.length > 0) {
        const currId = queue.shift();
        const incomingLines = lines.filter((line) => line.toNodeId === currId);
        incomingLines.forEach((line) => {
          if (!visited.has(line.fromNodeId)) {
            visited.add(line.fromNodeId);
            const fromNode = nodes.find((n) => n.id === line.fromNodeId);
            if (fromNode) {
              result.push(fromNode);
              queue.push(line.fromNodeId);
            }
          }
        });
      }
      return result;
    };
    const localPreNodes = eNode ? getAllPreNodes(eNode.id) : [];
    // 始终包含开始节点
    const startNode = nodes.find((n) => n.type === "start");
    if (
      startNode &&
      startNode.id !== eNode?.id &&
      !localPreNodes.find((n) => n.id === startNode.id)
    ) {
      localPreNodes.push(startNode);
    }
    const mergedPreNodes = uniqBy(
      localPreNodes.concat(externalPreNodes || []),
      (item) => item.id,
    );
    return [nodes, lines, mergedPreNodes];
  }, [flowConf, node, externalPreNodes]);
  // 从当前节点的inParams获取变量列表
  const vars = useMemo(() => {
    const varItems: LogicFlow.VarItem[] = [];
    (node.inParams || [])
      .filter((param) => !!param.name)
      .forEach((param) => {
        varItems.push({
          id: param.id,
          name: param.name,
          dataType: param.dataType,
        });
      });
    return varItems;
  }, [node.inParams]);
  const handleUpdateNode = (newNode: FlowNodePatch) => {
    onUpdateNode(newNode);
  };
  return {
    nodes,
    lines,
    preNodes,
    vars,
    node: node as NodeType,
    onUpdateNode: handleUpdateNode,
    onUpdateNodes,
  };
};

export default useFlowNode;
