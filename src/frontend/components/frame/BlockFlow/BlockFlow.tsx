/*
 * @Author: zhangchun
 * @Date: 2026-09-16 02:36:46
 * @Last Modified by:   zhangchun
 * @Last Modified time: 2026-09-16 02:36:46
 */
import React, { useCallback, useEffect, useMemo, useRef } from "react";
import styles from "./BlockFlow.less";
import { FatFlow } from "components";
import type { FatFlowHandle } from "components";
import classNames from "classnames";
import { useSafeState } from "ahooks";
import {
  FlowEditDrawer,
  AddFlowNodeSelector,
  BlockFlowNode,
  FlowRunLogDrawer,
  FlowSelectorModal,
  FlowMeta,
} from "./components";
import { get, isEmpty, omit, uniqBy } from "lodash";
import { flow, basic } from "utils";
import AutoSizer from "react-virtualized-auto-sizer";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  onUpdateRunResult,
  onIncrementBoardFlowRunning,
  onDecrementBoardFlowRunning,
} from "reducers/flow/flowSlice";

interface BlockFlowProps {
  flow: LogicFlow.Flow;
  showToolbar: boolean;
  flowToolbar?: Block.FlowToolbar;
  flowStyle?: Block.FlowStyle;
  // 更新flow
  onUpdateFlow: (newFlow: LogicFlow.Flow) => void;
  i18n: I18nFn;
  // 是否是在flow节点下
  inFlowNode?: boolean;
  externalPreNodes?: LogicFlow.Node[];
  // 保存flow配置
  onSaveFlow: () => Promise<any>;
  omitTypes?: string[];
  // 分类排序
  categoriesSort?: string[];
  // 运行参数
  inputs?: Record<string, any>;
  // 是否自动运行
  autoRun?: boolean;
  // 结束节点输出回调
  onEndOutput?: (output: any) => void;
}

interface AddShowParam {
  mousePos: UI.Position;
  flowPos: UI.Position;
  nodeId?: string;
  dotId?: string;
}

interface AddFlowNodeExtra {
  flowMeta: FlowMeta;
  flow: LogicFlow.Flow;
}

const BlockFlow = (props: BlockFlowProps) => {
  const {
    flow: flowConf,
    showToolbar,
    flowToolbar,
    flowStyle,
    onUpdateFlow,
    i18n,
    inFlowNode,
    externalPreNodes,
    onSaveFlow,
    omitTypes,
    categoriesSort,
    inputs,
    autoRun,
    onEndOutput,
  } = props;
  const { nodes = [], lines = [] } = flowConf;

  const [editNodeId, setEditNodeId] = useSafeState<string>();
  const editNode = useMemo(() => {
    return flowConf.nodes.find((item) => item.id === editNodeId);
  }, [flowConf.nodes, editNodeId]);

  const [addShowParam, setAddShowParam] = useSafeState<AddShowParam>();
  const [flowSelectorOpen, setFlowSelectorOpen] = useSafeState(false);
  const [flowSelectorType, setFlowSelectorType] = useSafeState<string>();
  const [flowSelectorParams, setFlowSelectorParams] =
    useSafeState<AddShowParam>();

  const externalPreNodesUniq = useMemo(() => {
    return uniqBy(externalPreNodes || [], (item) => item.id);
  }, [externalPreNodes]);

  const getAllPreNodes = useCallback(
    (targetId: string) => {
      const result: LogicFlow.Node[] = [];
      const visited = new Set<string>();
      const queue: string[] = [targetId];
      while (queue.length > 0) {
        const currId = queue.shift();
        if (!currId) continue;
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
    },
    [lines, nodes],
  );

  const getPreNodesForNode = useCallback(
    (targetId: string) => {
      return uniqBy(
        getAllPreNodes(targetId).concat(externalPreNodesUniq),
        (item) => item.id,
      );
    },
    [externalPreNodesUniq, getAllPreNodes],
  );

  const handleUpdateNodes = (newNodes: LogicFlow.Node[]) => {
    const newFlow: LogicFlow.Flow = {
      ...flowConf,
      nodes: newNodes,
    };
    onUpdateFlow(newFlow);
  };
  const handleUpdateLines = (newLines: LogicFlow.Line[]) => {
    const newFlow: LogicFlow.Flow = {
      ...flowConf,
      lines: newLines,
    };
    onUpdateFlow(newFlow);
  };

  // 添加节点到流程图
  const handleAddNodeToFlow = (
    type: string,
    mousePos: UI.Position,
    nodeId?: string,
    dotId?: string,
    extra?: AddFlowNodeExtra,
  ) => {
    if (!mousePos) {
      return;
    }

    if (
      (type === "etlFlow" || type === "screenFlow" || type === "thinkFlow") &&
      !extra
    ) {
      setFlowSelectorParams({
        mousePos,
        flowPos: addShowParam!.flowPos,
        nodeId,
        dotId,
      });
      setFlowSelectorType(type);
      setFlowSelectorOpen(true);
      setAddShowParam(undefined);
      return;
    }

    const edgeId = dotId?.startsWith("edge:")
      ? dotId.slice("edge:".length)
      : "";
    if (edgeId) {
      const tLine = flowConf.lines.find((l) => l.id === edgeId);
      const fromNode = tLine
        ? flowConf.nodes.find((n) => n.id === tLine.fromNodeId)
        : undefined;
      const toNode = tLine
        ? flowConf.nodes.find((n) => n.id === tLine.toNodeId)
        : undefined;

      if (!tLine || !fromNode || !toNode) {
        setAddShowParam(undefined);
        return;
      }

      const isLeftToRight = Number(fromNode.pos.x) <= Number(toNode.pos.x);

      const defaultW =
        type === "loop" || type === "iteration"
          ? 500
          : type === "endLoop"
            ? 120
            : 360;
      const defaultH = type === "loop" || type === "iteration" ? 300 : 86;
      const gap = 80;

      const newNodePos = {
        x: (Number(fromNode.pos.x) + Number(toNode.pos.x)) / 2,
        y: (Number(fromNode.pos.y) + Number(toNode.pos.y)) / 2,
      };

      const [baseNode] = flow.getNewNode(
        i18n.text,
        type,
        i18n.text(`block.flow.node.${type}.defaultName`),
        flowConf,
        newNodePos,
        undefined,
        undefined,
        extra,
      );
      const newNode: LogicFlow.Node = {
        ...baseNode,
        dotsDirection: isLeftToRight ? "leftToRight" : "rightToLeft",
        pos: {
          ...baseNode.pos,
          w: baseNode.pos.w || defaultW,
          h: baseNode.pos.h || defaultH,
        },
      };

      const nodeB = toNode;
      const deltaX = Number(nodeB.pos.x) - Number(newNode.pos.x);
      const deltaY = Number(nodeB.pos.y) - Number(newNode.pos.y);

      let shiftX = 0;
      let shiftY = 0;
      let moveDir: "right" | "left" | "down" | "up" | "none" = "none";

      if (Math.abs(deltaX) > Math.abs(deltaY)) {
        const minDist =
          (Number(nodeB.pos.w || 360) + Number(newNode.pos.w || defaultW)) / 2 +
          gap;
        if (deltaX > 0) {
          if (deltaX < minDist) {
            shiftX = minDist - deltaX;
            moveDir = "right";
          }
        } else {
          if (-deltaX < minDist) {
            shiftX = -(minDist + deltaX);
            moveDir = "left";
          }
        }
      } else {
        const minDist =
          (Number(nodeB.pos.h || 86) + Number(newNode.pos.h || defaultH)) / 2 +
          gap;
        if (deltaY > 0) {
          if (deltaY < minDist) {
            shiftY = minDist - deltaY;
            moveDir = "down";
          }
        } else {
          if (-deltaY < minDist) {
            shiftY = -(minDist + deltaY);
            moveDir = "up";
          }
        }
      }

      const movedNodes = flowConf.nodes.map((n) => {
        if (moveDir === "right" && Number(n.pos.x) >= Number(nodeB.pos.x)) {
          return { ...n, pos: { ...n.pos, x: Number(n.pos.x) + shiftX } };
        }
        if (moveDir === "left" && Number(n.pos.x) <= Number(nodeB.pos.x)) {
          return { ...n, pos: { ...n.pos, x: Number(n.pos.x) + shiftX } };
        }
        if (moveDir === "down" && Number(n.pos.y) >= Number(nodeB.pos.y)) {
          return { ...n, pos: { ...n.pos, y: Number(n.pos.y) + shiftY } };
        }
        if (moveDir === "up" && Number(n.pos.y) <= Number(nodeB.pos.y)) {
          return { ...n, pos: { ...n.pos, y: Number(n.pos.y) + shiftY } };
        }
        return n;
      });

      const incomingPos = isLeftToRight ? "left" : "right";
      const outgoingPos = isLeftToRight ? "right" : "left";
      const inDotId =
        newNode.dots.find((d) => d.position === incomingPos)?.id ||
        newNode.dots?.[0]?.id;
      const outDotId =
        newNode.dots.find((d) => d.position === outgoingPos)?.id ||
        newNode.dots?.[1]?.id ||
        newNode.dots?.[0]?.id;

      // 静态节点（无锚点）不参与连线，直接添加节点，保留原边线
      if (!inDotId || !outDotId) {
        onUpdateFlow({
          ...flowConf,
          nodes: movedNodes.concat(newNode),
        });
        setAddShowParam(undefined);
        return;
      }

      const line1: LogicFlow.Line = {
        id: basic.uuid(),
        fromNodeId: tLine.fromNodeId,
        fromDotId: tLine.fromDotId,
        toNodeId: newNode.id,
        toDotId: inDotId,
      };
      const line2: LogicFlow.Line = {
        id: basic.uuid(),
        fromNodeId: newNode.id,
        fromDotId: outDotId,
        toNodeId: tLine.toNodeId,
        toDotId: tLine.toDotId,
      };

      onUpdateFlow({
        ...flowConf,
        nodes: movedNodes.concat(newNode),
        lines: flowConf.lines
          .filter((l) => l.id !== tLine.id)
          .concat(line1, line2),
      });

      setAddShowParam(undefined);
      return;
    }

    // 校验：如果触发节点不在当前flow中，则不进行连接
    let sourceNodeId = nodeId;
    let sourceDotId = dotId;
    if (sourceNodeId && !nodes.find((n) => n.id === sourceNodeId)) {
      sourceNodeId = undefined;
      sourceDotId = undefined;
    }

    const [baseNode, newLine] = flow.getNewNode(
      i18n.text,
      type,
      i18n.text(`block.flow.node.${type}.defaultName`),
      flowConf,
      mousePos,
      sourceNodeId,
      sourceDotId,
      extra,
    );
    let newNode: LogicFlow.Node = baseNode;
    const newFlow: LogicFlow.Flow = {
      ...flowConf,
      nodes: flowConf.nodes.concat(newNode),
      lines: newLine ? flowConf.lines.concat(newLine) : flowConf.lines,
    };
    onUpdateFlow(newFlow);
    // 关闭添加弹框
    setAddShowParam(undefined);
  };

  // 从流程图中删除节点
  const handleDeleteNode = (nodeId: string) => {
    // 如果当前节点正在编辑，关闭编辑弹框
    if (editNodeId === nodeId) {
      setEditNodeId(undefined);
    }
    const newFlow: LogicFlow.Flow = {
      ...flowConf,
      nodes: flowConf.nodes.filter((item) => item.id !== nodeId),
      lines: flowConf.lines.filter(
        (item) => item.fromNodeId !== nodeId && item.toNodeId !== nodeId,
      ),
    };
    onUpdateFlow(newFlow);
  };

  // 从流程图中删除边线
  const handleDeleteLine = (lineId: string) => {
    const newFlow: LogicFlow.Flow = {
      ...flowConf,
      lines: flowConf.lines.filter((item) => item.id !== lineId),
    };
    onUpdateFlow(newFlow);
  };

  // 在流程图中改变边线入点
  const handleChangeToDot = (
    lineId: string,
    toNodeId: string,
    toDotId: string,
  ) => {
    const newFlow: LogicFlow.Flow = {
      ...flowConf,
      lines: flowConf.lines.map((line) => {
        if (line.id === lineId) {
          const toNode = flowConf.nodes.find((n) => n.id === toNodeId);
          const toDot = toNode?.dots?.find((d) => d.id === toDotId);
          if (toDot && toNodeId !== line.fromNodeId) {
            return { ...line, toNodeId, toDotId };
          }
        }
        return line;
      }),
    };
    onUpdateFlow(newFlow);
  };

  // 校验连接是否合法
  const handleCheckConnection = (
    fromNodeId: string,
    fromDotId: string,
    toNodeId: string,
    toDotId: string,
  ) => {
    // 校验：连接的两个节点必须都在当前flowConf.nodes中
    const fromNode = nodes.find((n) => n.id === fromNodeId);
    const toNode = nodes.find((n) => n.id === toNodeId);
    if (!fromNode || !toNode) {
      return false;
    }
    // 两个dot不能重复连线
    if (
      flowConf.lines.find(
        (line) =>
          (line.fromNodeId === fromNodeId &&
            line.fromDotId === fromDotId &&
            line.toNodeId === toNodeId &&
            line.toDotId === toDotId) ||
          fromNodeId === toNodeId, // 节点不能自己连自己
      )
    ) {
      return false;
    }
    return true;
  };

  // 新增边线
  const handleAddLine = (
    fromNodeId: string,
    fromDotId: string,
    toNodeId: string,
    toDotId: string,
  ) => {
    if (!handleCheckConnection(fromNodeId, fromDotId, toNodeId, toDotId)) {
      return;
    }
    const newLine: LogicFlow.Line = {
      id: basic.uuid(),
      fromNodeId,
      fromDotId,
      toNodeId,
      toDotId,
    };
    const newFlow: LogicFlow.Flow = {
      ...flowConf,
      lines: flowConf.lines.concat(newLine),
    };
    onUpdateFlow(newFlow);
  };

  // 更新缩放值。自适应缩放的比例由视图计算，不写入流程
  const handleUpdateZoom = (zoom: number) => {
    if (flowConf.zoomType !== "custom" || zoom === flowConf.zoom) {
      return;
    }
    onUpdateFlow({ ...flowConf, zoom });
  };

  // 更新缩放类型。切到自定义时带上当前画面比例，一次写入
  const handleUpdateZoomType = (zoomType: string, zoom?: number) => {
    const zoomUnchanged = zoom === undefined || zoom === flowConf.zoom;
    if (zoomType === flowConf.zoomType && zoomUnchanged) {
      return;
    }
    onUpdateFlow({
      ...flowConf,
      zoomType,
      ...(typeof zoom === "number" ? { zoom } : {}),
    });
  };

  // 更新节点名称
  const handleUpdateNodeName = (nodeId: string, name: string) => {
    const newFlow: LogicFlow.Flow = {
      ...flowConf,
      nodes: flowConf.nodes.map((item) => {
        if (item.id === nodeId && name) {
          return { ...item, name };
        }
        return item;
      }),
    };
    onUpdateFlow(newFlow);
  };

  // 更新节点位置
  const handleUpdateNodePos = (
    nodeId: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => {
    const uNode = flowConf.nodes.find((n) => n.id === nodeId);
    if (!uNode) {
      return;
    }
    const pos = uNode.pos;
    if (pos?.x === x && pos?.y === y && pos?.w === w && pos?.h === h) {
      return;
    }
    onUpdateFlow({
      ...flowConf,
      nodes: flowConf.nodes.map((item) => {
        if (item.id === uNode.id) {
          return { ...item, pos: { x, y, w, h } };
        }
        return item;
      }),
    });
  };

  const handleUpdateNode = (newNode: LogicFlow.Node) => {
    onUpdateFlow({
      ...flowConf,
      nodes: flowConf.nodes.map((n) => (n.id === newNode.id ? newNode : n)),
    });
  };

  const handleShowAddSelector = (
    pos: UI.Position,
    flowPos: UI.Position,
    triggerNodeId?: string,
    dotId?: string,
  ) => {
    if (
      (dotId && addShowParam?.dotId !== dotId) ||
      (!dotId && (!addShowParam || addShowParam?.dotId))
    ) {
      setAddShowParam({ mousePos: pos, flowPos, nodeId: triggerNodeId, dotId });
    }
  };

  const handleCloseAddSelector = () => {
    setAddShowParam(undefined);
  };

  const handleClose = () => {
    setEditNodeId(undefined);
  };

  const handleConfirmFlowSelector = (
    selected: FlowMeta,
    flowData: LogicFlow.Flow,
  ) => {
    if (
      !flowSelectorType ||
      !flowSelectorParams ||
      !flowSelectorParams.flowPos
    ) {
      return;
    }
    handleAddNodeToFlow(
      flowSelectorType,
      flowSelectorParams.flowPos,
      flowSelectorParams.nodeId,
      flowSelectorParams.dotId,
      {
        flowMeta: selected,
        flow: flowData,
      },
    );
    setFlowSelectorOpen(false);
  };

  const [logDrawerVisible, setLogDrawerVisible] = useSafeState(false);
  const [currentRunResult, setCurrentRunResult] = useSafeState<any>();
  const dispatch = useAppDispatch();
  const runResults = useAppSelector((state) => state.flow.runResults);
  const boardRunKey = useAppSelector((state) => state.flow.boardRunKey);
  const scheduledFlowEvent = useAppSelector(
    (state) => state.flow.scheduledFlowEvent,
  );

  const fatFlowRef = useRef<FatFlowHandle>(null);

  useEffect(() => {
    if (boardRunKey > 0) {
      dispatch(onIncrementBoardFlowRunning());
      fatFlowRef.current?.handleRun().finally(() => {
        dispatch(onDecrementBoardFlowRunning());
      });
    }
  }, [boardRunKey]);

  // Forward scheduled flow events to FatFlow for node visual updates
  useEffect(() => {
    if (scheduledFlowEvent && fatFlowRef.current) {
      fatFlowRef.current.handleFlowEvent(scheduledFlowEvent);
    }
  }, [scheduledFlowEvent]);

  const handleShowLog = (nodeId: string, runResult: any) => {
    if (runResult) {
      const node = flowConf.nodes.find((n) => n.id === nodeId);
      setCurrentRunResult({
        ...runResult,
        nodeName: node?.name || runResult.nodeName,
      });
      setLogDrawerVisible(true);
    }
  };

  const flowNodes: Draw.FlowNode[] = useMemo(() => {
    const types = flow.getSysNodeTypes();
    const nodeSelfKeyById = new Map<string, string>();
    nodes.forEach((n) => {
      nodeSelfKeyById.set(n.id, $.toKey(omit(n, "pos")));
    });

    const getPreNodesKey = (targetId: string) => {
      const preNodes = getPreNodesForNode(targetId);
      return $.toKey(
        preNodes.map((p) => {
          const key = nodeSelfKeyById.get(p.id) ?? $.toKey(omit(p, "pos"));
          return `${p.id}:${key}`;
        }),
      );
    };

    return nodes.map((node) => {
      const typeItem = types.find((t) => t.type === node.type.valueOf());
      const nodeType = node.type.valueOf();
      const selfKey = nodeSelfKeyById.get(node.id) || "";
      const refreshFlag =
        nodeType === "loop" || nodeType === "iteration"
          ? `${selfKey}_${getPreNodesKey(node.id)}`
          : selfKey;
      return {
        id: node.id,
        x: node.pos.x,
        y: node.pos.y,
        w: node.pos.w,
        h: node.pos.h,
        name: node.name,
        type: node.type,
        // 过滤掉一些不必要展示的dots
        dots: flow.filterNodeDots(
          node.type,
          node.dotsDirection,
          flowStyle?.line,
          node.dots,
        ),
        // 节点主题颜色
        color: typeItem?.color,
        deletable: flow.isDeletableNode(node),
        hideTitle: node.hideTitle,
        refreshFlag,
        // Pass runResult from Redux store
        runResult: runResults[node.id],
      };
    });
  }, [flowStyle, getPreNodesForNode, nodes, runResults]);

  const flowLines: Draw.FlowEdge[] = useMemo(() => {
    return lines.map((line) => {
      return {
        id: line.id,
        fromId: line.fromNodeId,
        toId: line.toNodeId,
        startDotId: line.fromDotId,
        endDotId: line.toDotId,
      };
    });
  }, [lines]);

  useEffect(() => {
    // 如果没有节点，添加结束与开始节点
    if (isEmpty(nodes)) {
      // Agent 流程：end 节点固定输出 result (number)。
      // 由 fat-monitor Agent 标记 flow.flowRole === "agent" 触发，
      // 该变量作为 AI 检测规则的判定值来源，不可修改。
      const isAgentFlow = (flowConf as LogicFlow.Flow).flowRole === "agent";
      const endNodeInParams: LogicFlow.InParams = isAgentFlow
        ? [
            {
              id: basic.uuid(),
              name: "result",
              dataType: "number",
            },
          ]
        : [];
      const endNodeOutParams: LogicFlow.OutParams = isAgentFlow
        ? [
            {
              id: "result",
              name: "result",
              dataType: "number",
            },
          ]
        : [];
      const startNode: LogicFlow.Node = {
        id: basic.uuid(),
        pos: { x: 100, y: 200, w: 360, h: 86 },
        name: i18n.text("block.flow.node.start.defaultName"),
        type: "start" as LogicFlow.NodeType,
        dotsDirection: "leftToRight",
        description: i18n.text("block.flow.type.start.default.description"),
        dots: [{ id: basic.uuid(), position: "right" }],
        inParams: [],
        outParams: [],
      };
      const endNode: LogicFlow.Node = {
        id: basic.uuid(),
        pos: { x: 600, y: 200, w: 360, h: 86 },
        name: i18n.text("block.flow.node.end.defaultName"),
        type: "end" as LogicFlow.NodeType,
        description: i18n.text("block.flow.type.end.default.description"),
        dotsDirection: "leftToRight",
        dots: [{ id: basic.uuid(), position: "left" }],
        inParams: endNodeInParams,
        outParams: endNodeOutParams,
      };
      handleUpdateNodes([startNode, endNode]);
    }
  }, [$.toKey(nodes), i18n.locale, flowConf]);

  const blockFlowId = useMemo(() => basic.uuid(), []);
  const triggerNode = useMemo(() => {
    return addShowParam?.nodeId
      ? flowConf.nodes.find((n) => n.id === addShowParam?.nodeId)
      : undefined;
  }, [addShowParam?.nodeId, flowConf.nodes]);

  return (
    <div id={blockFlowId} className={classNames(styles.container)}>
      <AddFlowNodeSelector
        show={!!addShowParam}
        blockFlowId={blockFlowId}
        triggerNode={triggerNode}
        triggerDotId={addShowParam?.dotId}
        pos={addShowParam?.mousePos}
        flowPos={addShowParam?.flowPos}
        onAddNodeToFlow={handleAddNodeToFlow}
        onClose={handleCloseAddSelector}
        inFlowNode={inFlowNode}
        omitTypes={omitTypes}
        categoriesSort={categoriesSort}
      >
        <AutoSizer
          disableWidth={false}
          disableHeight={false}
          className={classNames(styles.autoSizer)}
        >
          {({ width, height }) => {
            return (
              <FatFlow
                ref={fatFlowRef}
                flowId={flowConf.id}
                flow={flowConf}
                i18n={i18n}
                nodes={flowNodes}
                edges={flowLines}
                width={width}
                height={height}
                showToolbar={showToolbar}
                flowToolbar={flowToolbar}
                flowStyle={flowStyle}
                zoom={flowConf.zoom}
                zoomMin={10}
                zoomMax={200}
                zoomType={flowConf.zoomType}
                onUpdateNodePos={handleUpdateNodePos}
                onUpdateZoom={handleUpdateZoom}
                onDeleteNode={handleDeleteNode}
                onDeleteEdge={handleDeleteLine}
                onUpdateZoomType={handleUpdateZoomType}
                onAddNode={(pos, flowPos, tNode, _tNodeInfo, dot) =>
                  handleShowAddSelector(pos, flowPos, tNode?.id, dot?.id)
                }
                onChangeEdgeToDot={handleChangeToDot}
                onUpdateNodeName={handleUpdateNodeName}
                onAddEdge={handleAddLine}
                onCheckConnection={handleCheckConnection}
                onSelectNode={(nodeId) => {
                  setEditNodeId(nodeId);
                  setLogDrawerVisible(false);
                }}
                onSaveFlow={onSaveFlow}
                onShowLog={handleShowLog}
                onBlankClick={() => {
                  setEditNodeId(undefined);
                }}
                onNodeRunStatusChange={(nodeId, status, result) => {
                  dispatch(
                    onUpdateRunResult({
                      nodeId,
                      result: { ...result, status },
                    }),
                  );
                  if (status === "success" && onEndOutput) {
                    const node = flowConf.nodes.find((n) => n.id === nodeId);
                    if (node?.type === "end") {
                      onEndOutput(result);
                    }
                  }
                }}
                inputs={inputs}
                autoRun={autoRun}
                renderNodeContent={(i18n, _, nodeInfo, onUpdateNodePos) => {
                  const node = nodes.find((item) => item.id === nodeInfo.id);
                  return node ? (
                    <BlockFlowNode
                      node={node}
                      i18n={i18n}
                      outerPreNodes={getPreNodesForNode(node.id)}
                      flowStyle={flowStyle}
                      onUpdateNodePos={onUpdateNodePos}
                      onUpdateNode={handleUpdateNode}
                    />
                  ) : null;
                }}
              />
            );
          }}
        </AutoSizer>
        <FlowEditDrawer
          flowConf={flowConf}
          externalPreNodes={externalPreNodesUniq}
          editNode={editNode}
          onUpdateNodeName={handleUpdateNodeName}
          onDeleteNode={handleDeleteNode}
          onUpdateNodes={handleUpdateNodes}
          onClose={() => handleClose()}
          onShowLog={handleShowLog}
          runResult={editNode ? runResults[editNode.id] : undefined}
          flowStyle={flowStyle}
        />
        <FlowRunLogDrawer
          visible={logDrawerVisible}
          onClose={() => setLogDrawerVisible(false)}
          runResult={currentRunResult}
        />
        <FlowSelectorModal
          open={flowSelectorOpen}
          type={flowSelectorType}
          onCancel={() => setFlowSelectorOpen(false)}
          onConfirm={handleConfirmFlowSelector}
        />
      </AddFlowNodeSelector>
    </div>
  );
};

export default BlockFlow;
