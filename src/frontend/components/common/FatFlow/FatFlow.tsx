import { basic } from "utils";
import { getServerBase } from "@/utils/serverInfo";
import { getRequestLocale } from "@/utils/requests";
import React, {
  useEffect,
  useRef,
  useCallback,
  useImperativeHandle,
} from "react";
import styles from "./FatFlow.less";
import { Graph, Shape } from "@antv/x6";
import { register } from "@antv/x6-react-shape";
import classNames from "classnames";
import { FlowToolbar, FatNode } from "./components";
import { isEqual } from "lodash";
import { useSafeState, useDeepCompareEffect } from "ahooks";

interface FatFlowProps<T> {
  i18n: I18nFn;
  flow?: LogicFlow.Flow;
  nodes: Draw.FlowNode[];
  edges: Draw.FlowEdge[];
  showToolbar?: boolean;
  flowToolbar?: Block.FlowToolbar;
  flowStyle?: Block.FlowStyle;
  // 最小缩放值
  zoomMin: number;
  // 最大缩放值
  zoomMax: number;
  // 缩放类型 auto-自适应  custom-自定义缩放值
  zoomType: "atuo" | "custom" | string;
  // 缩放值
  zoom: number;
  // 保存flow配置
  onSaveFlow: () => Promise<any>;
  // 卡片内容渲染
  renderNodeContent: (
    i18n: I18nFn,
    node: Draw.FlowNode,
    nodeInfo: T,
    onUpdateNodePos?: (
      nodeId: string,
      x: number,
      y: number,
      w: number,
      h: number,
    ) => void,
  ) => React.ReactNode;
  // 更新zoom
  onUpdateZoom?: (zoom: number) => void;
  // 更新zoomType。切到自定义缩放时带上当前画面比例，避免两次写入互相覆盖
  onUpdateZoomType?: (zoomType: string, zoom?: number) => void;
  // 添加节点
  onAddNode?: (
    clickPos: UI.Position,
    flowPos: UI.Position,
    triggerNode?: Draw.FlowNode,
    triggerNodeInfo?: T,
    // 父节点点击添加的点
    triggerDot?: Draw.FlowDot,
  ) => void;
  // 添加线
  onAddEdge?: (
    fromNodeId: string,
    fromDotId: string,
    toNodeId: string,
    toDotId: string,
  ) => void;
  // 更新node名称
  onUpdateNodeName?: (nodeId: string, name: string) => void;
  // 修改节点位置，大小
  onUpdateNodePos?: (
    nodeId: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => void;
  // 删除边线
  onDeleteEdge?: (edgetId: string) => void;
  // 图表宽度
  width: number;
  // 图表高度
  height: number;
  // 删除节点
  onDeleteNode?: (nodeId: string) => void;
  // 更改边线入点
  onChangeEdgeToDot?: (
    edgeId: string,
    toNodeId: string,
    toDotId: string,
  ) => void;
  // 选中节点
  onSelectNode?: (nodeId: string) => void;
  // 校验连接
  onCheckConnection?: (
    fromNodeId: string,
    fromDotId: string,
    toNodeId: string,
    toDotId: string,
  ) => boolean;
  flowId: string;
  // 空白处点击
  onBlankClick?: () => void;
  // 查看运行日志
  onShowLog?: (nodeId: string, runResult: any) => void;
  // 节点运行状态变更
  onNodeRunStatusChange?: (
    nodeId: string,
    status: "running" | "success" | "failed",
    result?: any,
  ) => void;
  // 运行参数
  inputs?: Record<string, any>;
  // 是否自动运行
  autoRun?: boolean;
}

register({
  shape: "fat-node",
  component: FatNode,
  effect: ["data"],
});

Graph.registerConnector(
  "smart-smooth",
  (sourcePoint, targetPoint, routePoints, args: any) => {
    const { sourcePos = "right", targetPos = "left" } = args || {};
    const offset = 50;

    const getDirectionVector = (pos: string) => {
      switch (pos) {
        case "left":
          return { x: -1, y: 0 };
        case "right":
          return { x: 1, y: 0 };
        case "top":
          return { x: 0, y: -1 };
        case "bottom":
          return { x: 0, y: 1 };
        default:
          return { x: 1, y: 0 };
      }
    };

    const v1 = getDirectionVector(sourcePos);
    const v2 = getDirectionVector(targetPos);

    // Control points
    // p1 = start + v1 * offset
    const p1 = {
      x: sourcePoint.x + v1.x * offset,
      y: sourcePoint.y + v1.y * offset,
    };

    // p2 = end + v2 * offset (since end dot is also facing out, we add the vector to get the point 'in front' of it)
    const p2 = {
      x: targetPoint.x + v2.x * offset,
      y: targetPoint.y + v2.y * offset,
    };

    const pathData = `M ${sourcePoint.x} ${sourcePoint.y} C ${p1.x} ${p1.y} ${p2.x} ${p2.y} ${targetPoint.x} ${targetPoint.y}`;
    return pathData;
  },
  true,
);

export interface FatFlowHandle {
  handleRun: (runInputs?: Record<string, any>) => Promise<void>;
  handleFlowEvent: (event: any) => void;
}

// 基本流程图
const FatFlowInner = <T extends LogicFlow.Node>(
  props: FatFlowProps<T>,
  ref: React.Ref<FatFlowHandle>,
) => {
  const {
    flow,
    nodes,
    edges,
    flowId,
    renderNodeContent,
    onAddNode,
    onDeleteNode,
    onDeleteEdge,
    showToolbar,
    flowToolbar,
    flowStyle,
    zoom,
    zoomMin,
    zoomMax,
    zoomType,
    onUpdateZoom,
    onUpdateZoomType,
    onUpdateNodePos,
    onUpdateNodeName,
    onSelectNode,
    onChangeEdgeToDot,
    onAddEdge,
    onCheckConnection,
    width,
    height,
    i18n,
    onSaveFlow,
    onShowLog,
    onNodeRunStatusChange,
    inputs,
    autoRun,
  } = props;
  const flowLineStyle = flowStyle?.line;
  const routeType = flowLineStyle?.routeType;
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<Graph | null>(null);
  const [graphInstance, setGraphInstance] = useSafeState<Graph | null>(null);
  const [isRunning, setIsRunning] = useSafeState(false);

  useDeepCompareEffect(() => {
    if (autoRun && inputs) {
      handleRun();
    }
  }, [inputs, autoRun]);

  const getAnchorArgs = useCallback(
    (
      position: string,
      options?: {
        nodeId?: string;
        dotId?: string;
        nodeW?: number;
        nodeH?: number;
      },
    ) => {
      const OFFSET = 4;
      const baseArgs =
        position === "top"
          ? { dy: -OFFSET }
          : position === "bottom"
            ? { dy: OFFSET }
            : position === "left"
              ? { dx: -OFFSET }
              : position === "right"
                ? { dx: OFFSET }
                : {};

      const { nodeId, dotId, nodeW, nodeH } = options || {};
      if (!nodeId || !dotId || !nodeW || !nodeH) return baseArgs;

      const nodeEl = document.getElementById(nodeId);
      if (!nodeEl) return baseArgs;
      const dotEl = nodeEl.querySelector(
        `[data-dot-id="${dotId}"]`,
      ) as HTMLElement | null;
      if (!dotEl) return baseArgs;

      const nodeRect = nodeEl.getBoundingClientRect();
      const dotRect = dotEl.getBoundingClientRect();
      const scaleX = nodeW > 0 ? nodeRect.width / nodeW : 1;
      const scaleY = nodeH > 0 ? nodeRect.height / nodeH : 1;
      const centerX =
        (dotRect.left - nodeRect.left + dotRect.width / 2) / (scaleX || 1);
      const centerY =
        (dotRect.top - nodeRect.top + dotRect.height / 2) / (scaleY || 1);

      if (position === "left" || position === "right") {
        return { ...baseArgs, dy: centerY - nodeH / 2 };
      }
      if (position === "top" || position === "bottom") {
        return { ...baseArgs, dx: centerX - nodeW / 2 };
      }
      return baseArgs;
    },
    [],
  );
  const runningStartAtRef = useRef<Map<string, number>>(new Map());
  const runningEndTimerRef = useRef<Map<string, any>>(new Map());
  const onUpdateZoomRef = useRef(onUpdateZoom);
  const zoomTypeRef = useRef(zoomType);
  const viewZoomRef = useRef(zoom);
  // 工具栏显示的比例。自适应缩放只改这里，不写回流程配置
  const [viewZoom, setViewZoom] = useSafeState(zoom);
  const renderNodeContentRef = useRef(renderNodeContent);
  const onAddNodeRef = useRef(onAddNode);
  const onUpdateNodePosRef = useRef(onUpdateNodePos);
  const onDeleteNodeRef = useRef(onDeleteNode);
  const onDeleteEdgeRef = useRef(onDeleteEdge);
  const onAddEdgeRef = useRef(onAddEdge);
  const onCheckConnectionRef = useRef(onCheckConnection);
  const onUpdateNodeNameRef = useRef(onUpdateNodeName);
  const onSelectNodeRef = useRef(onSelectNode);
  const routeTypeRef = useRef(routeType);
  const flowLineStyleRef = useRef(flowLineStyle);
  const onSaveFlowRef = useRef(onSaveFlow);
  const flowIdRef = useRef(flowId);
  const edgesRef = useRef(edges);
  const isRunningRef = useRef(isRunning);
  const onShowLogRef = useRef(onShowLog);
  const onNodeRunStatusChangeRef = useRef(onNodeRunStatusChange);
  const onBlankClickRef = useRef(props.onBlankClick);

  useEffect(() => {
    isRunningRef.current = isRunning;
    onShowLogRef.current = onShowLog;
    onNodeRunStatusChangeRef.current = onNodeRunStatusChange;
    onBlankClickRef.current = props.onBlankClick;
    onSaveFlowRef.current = onSaveFlow;
    flowIdRef.current = flowId;
  }, [
    isRunning,
    onShowLog,
    onNodeRunStatusChange,
    props.onBlankClick,
    onSaveFlow,
    flowId,
  ]);

  useEffect(() => {
    nodesRef.current = nodes;
    edgesRef.current = edges;
    onChangeEdgeToDotRef.current = onChangeEdgeToDot;
  }, [nodes, edges, onChangeEdgeToDot]);

  const runGuardRef = useRef(false);

  const handleRun = async (runInputs?: Record<string, any>) => {
    if (runGuardRef.current) {
      console.log("Flow already running, skipping...");
      return;
    }
    try {
      runGuardRef.current = true;
      console.log("Starting flow run...");
      setIsRunning(true);
      await onSaveFlowRef.current();
      console.log("Flow saved.");
      const currentFlowId = flowIdRef.current;
      console.log("Current flow ID:", currentFlowId);
      if (!currentFlowId && !flow) {
        console.error("No flow ID or flow config found!");
        return;
      }
      // Safety check: if runInputs is an event object (e.g. from onClick), ignore it
      let safeRunInputs = runInputs;
      if (
        safeRunInputs &&
        (safeRunInputs.nativeEvent ||
          safeRunInputs.preventDefault ||
          safeRunInputs.stopPropagation ||
          safeRunInputs.target)
      ) {
        safeRunInputs = undefined;
      }

      const finalInputs = safeRunInputs || inputs;
      const response = await fetch(getServerBase() + "/app/flow/runFlowTest", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
          "X-Locale": getRequestLocale(),
        },
        cache: "no-store",
        body: JSON.stringify({
          flowId: currentFlowId,
          flow,
          inputs: finalInputs,
        }),
      });

      if (!response.ok) {
        console.error("Flow execution failed");
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) return;

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        console.log("FatFlow SSE Received chunk size:", value?.length);
        buffer += decoder.decode(value, { stream: true });
        buffer = buffer.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

        const lines = buffer.split(/\n\n+/);
        buffer = lines.pop() || "";

        for (const line of lines) {
          try {
            const parts = line.split("\n").filter(Boolean);
            let eventType: string | undefined;
            const dataLines: string[] = [];

            for (const part of parts) {
              if (part.startsWith("event:")) {
                eventType = part.slice("event:".length).trim();
              } else if (part.startsWith("data:")) {
                dataLines.push(part.slice("data:".length).trim());
              }
            }

            if (dataLines.length === 0) continue;

            const payloadText = dataLines.join("\n");
            let payload: any = payloadText;
            try {
              payload = JSON.parse(payloadText);
            } catch {
              payload = payloadText;
            }

            if (payload && typeof payload === "object" && "type" in payload) {
              handleFlowEvent(payload);
            } else if (
              payload &&
              typeof payload === "object" &&
              ("node_id" in payload || "nodeId" in payload || "id" in payload)
            ) {
              handleFlowEvent({ type: eventType, data: payload });
            } else if (eventType) {
              handleFlowEvent({ type: eventType, data: payload });
            }
          } catch (e) {
            console.error("Error parsing SSE data", e);
          }
        }
      }
    } catch (error) {
      console.error("Error running flow:", error);
    } finally {
      runGuardRef.current = false;
      setIsRunning(false);
    }
  };

  useImperativeHandle(ref, () => ({
    handleRun,
    handleFlowEvent,
  }));

  const handleFlowEvent = (event: any) => {
    const { type, data } = event;
    const graph = graphRef.current;
    if (!graph) return;

    const nodeId = data?.node_id ?? data?.nodeId ?? data?.id;
    if (!nodeId) return;

    // console.log("FatFlow SSE Event:", type, nodeId);
    if (type === "node:start") {
      const cell = graph.getCellById(nodeId);
      const existingEndTimer = runningEndTimerRef.current.get(nodeId);
      if (existingEndTimer) {
        clearTimeout(existingEndTimer);
        runningEndTimerRef.current.delete(nodeId);
      }
      const startedAt = Date.now();
      runningStartAtRef.current.set(nodeId, startedAt);
      if (cell && cell.isNode()) {
        const currentData = cell.getData();
        // Ensure runningStyle has defaults if missing
        const runningStyle = currentData.flowStyleConf?.running || {
          lineColor: "green",
          lineType: "dash",
          lineAnimation: "dashMove",
          cardBorderColor: "green",
          errorColor: "red",
        };

        const currentRuntime = currentData?._runtimeFlowStyle;
        const originalColor =
          currentRuntime?.originalColor ?? currentData?.nodeInfo?.color;
        const originalFlowStyleConf =
          currentRuntime?.originalFlowStyleConf ?? currentData?.flowStyleConf;

        const nextRuntime = currentRuntime || {
          originalColor,
          originalFlowStyleConf,
        };

        // Apply running style to node
        const card = originalFlowStyleConf?.card;
        const cardBorder = card?.border;

        let nextCardBorder;
        // Check if border exists and has elements
        if (Array.isArray(cardBorder) && cardBorder.length > 0) {
          nextCardBorder = cardBorder.map((b: any) => ({
            ...b,
            color: runningStyle.cardBorderColor,
            // Force width to be visible if it was 0 or undefined, minimum 2px for running state
            width: Math.max(b.width || 0, 2),
          }));
        } else {
          // Force add a border if none exists
          nextCardBorder = [
            {
              id: basic.uuid(),
              position: "all",
              width: 2,
              color: runningStyle.cardBorderColor,
            },
          ];
        }

        const nextFlowStyleConf = {
          ...originalFlowStyleConf,
          card: {
            ...card,
            border: nextCardBorder,
          },
        };

        // console.log(`Applying running style to node ${nodeId}`, nextFlowStyleConf);

        cell.setData(
          {
            ...currentData,
            _runtimeFlowStyle: nextRuntime,
            nodeInfo: {
              ...currentData.nodeInfo,
              color: runningStyle.cardBorderColor,
              _originalColor: originalColor,
            },
            flowStyleConf: nextFlowStyleConf,
            runResult: {
              ...(currentData as any)?.runResult,
              ...data,
              nodeId,
              nodeName: currentData?.nodeInfo?.name,
              status: "running",
              startTime: startedAt,
            },
          },
          { overwrite: true },
        );

        // Force cell to update and re-render
        cell.trigger("change:data", { cell });
        onNodeRunStatusChangeRef.current?.(nodeId, "running", {
          ...data,
          nodeId,
          nodeName: currentData?.nodeInfo?.name,
          status: "running",
          startTime: startedAt,
        });
      }
      if (!cell || !cell.isNode()) {
        onNodeRunStatusChangeRef.current?.(nodeId, "running", {
          ...data,
          nodeId,
          status: "running",
          startTime: startedAt,
        });
      }

      // Update incoming edges (connections TO this node)
      if (cell && cell.isNode()) {
        const incomingEdges = graph.getConnectedEdges(cell, { incoming: true });
        if (incomingEdges) {
          incomingEdges.forEach((edge) => {
            if (!edge) return;
            const cellData = cell.getData(); // Get data again in case it changed
            const runningStyle = cellData.flowStyleConf?.running || {
              lineColor: "green",
              lineType: "dash",
              lineAnimation: "dashMove",
              cardBorderColor: "green",
            };
            if (runningStyle) {
              let strokeDasharray =
                runningStyle.lineType === "dash" ? "5 5" : "0";
              let style = "";

              if (runningStyle.lineAnimation === "dashMove") {
                if (strokeDasharray === "0") strokeDasharray = "5 5";
                style = "animation: ant-line-flow 30s linear infinite";
              } else if (runningStyle.lineAnimation === "dotMove") {
                strokeDasharray = "2 4";
                style = "animation: ant-line-flow 30s linear infinite";
              } else if (
                runningStyle.lineAnimation &&
                runningStyle.lineAnimation !== "none"
              ) {
                if (strokeDasharray === "0") strokeDasharray = "5 5";
                style = "animation: ant-line-flow 30s linear infinite";
              }

              edge.setAttrs({
                line: {
                  stroke: runningStyle.lineColor,
                  strokeDasharray,
                  style,
                },
              });

              const currentEdgeData = edge.getData?.() as any;
              edge.setData?.(
                {
                  ...(currentEdgeData || {}),
                  _runtimeFlowStyle: {
                    state: "running",
                    targetNodeId: nodeId,
                  },
                },
                { overwrite: true },
              );
            }
          });
        }
      }
    } else if (type === "node:end") {
      const startedAt = runningStartAtRef.current.get(nodeId) || 0;
      runningStartAtRef.current.delete(nodeId);
      const endedAt = Date.now();
      const duration = startedAt ? endedAt - startedAt : 0;
      const status = data?.success === false ? "failed" : "success";
      const statusPayload = {
        ...data,
        nodeId,
        status,
        startTime: startedAt,
        endTime: endedAt,
        duration,
      };
      const snapshotGraph = graphRef.current;
      const snapshotCell = snapshotGraph?.getCellById?.(nodeId);
      if (!snapshotCell || !snapshotCell.isNode?.()) {
        onNodeRunStatusChangeRef.current?.(nodeId, status, statusPayload);
      }

      const applyEnd = () => {
        const liveGraph = graphRef.current;
        if (!liveGraph) return;
        const cell = liveGraph.getCellById(nodeId);
        if (cell && cell.isNode()) {
          const currentData = cell.getData();
          const nextRunResult = {
            ...(currentData as any)?.runResult,
            ...data,
            nodeId,
            nodeName: currentData?.nodeInfo?.name,
            status,
            startTime: startedAt || (currentData as any)?.runResult?.startTime,
            endTime: endedAt,
            duration,
          };

          if (status === "failed") {
            const runningStyle = currentData.flowStyleConf?.running || {
              lineColor: "green",
              lineType: "dash",
              lineAnimation: "dashMove",
              cardBorderColor: "green",
              errorColor: "red",
            };

            const currentRuntime = currentData?._runtimeFlowStyle;
            const originalColor =
              currentRuntime?.originalColor ?? currentData?.nodeInfo?.color;
            const originalFlowStyleConf =
              currentRuntime?.originalFlowStyleConf ??
              currentData?.flowStyleConf;

            const nextRuntime = currentRuntime || {
              originalColor,
              originalFlowStyleConf,
            };

            const card = originalFlowStyleConf?.card;
            const cardBorder = card?.border;

            let nextCardBorder;
            if (Array.isArray(cardBorder) && cardBorder.length > 0) {
              nextCardBorder = cardBorder.map((b: any) => ({
                ...b,
                color: runningStyle.errorColor,
                width: Math.max(b.width || 0, 2),
              }));
            } else {
              nextCardBorder = [
                {
                  id: basic.uuid(),
                  position: "all",
                  width: 2,
                  color: runningStyle.errorColor,
                },
              ];
            }

            const nextFlowStyleConf = {
              ...originalFlowStyleConf,
              card: {
                ...card,
                border: nextCardBorder,
              },
            };

            cell.setData(
              {
                ...currentData,
                _runtimeFlowStyle: nextRuntime,
                nodeInfo: {
                  ...currentData.nodeInfo,
                  color: runningStyle.errorColor,
                  _originalColor: originalColor,
                },
                flowStyleConf: nextFlowStyleConf,
                runResult: nextRunResult,
              },
              { overwrite: true },
            );
          } else {
            const runtime = currentData?._runtimeFlowStyle;
            const restoreColor =
              currentData?.nodeInfo?._originalColor ?? runtime?.originalColor;
            const restoreFlowStyleConf = runtime?.originalFlowStyleConf;

            cell.setData(
              {
                ...currentData,
                _runtimeFlowStyle: undefined,
                nodeInfo: {
                  ...currentData.nodeInfo,
                  color: restoreColor ?? currentData?.nodeInfo?.color,
                  _originalColor: undefined,
                },
                flowStyleConf:
                  restoreFlowStyleConf ?? currentData?.flowStyleConf,
                runResult: nextRunResult,
              },
              { overwrite: true },
            );
          }
          cell.trigger("change:data", { cell });
          onNodeRunStatusChangeRef.current?.(nodeId, status, nextRunResult);
        }

        if (cell && cell.isNode()) {
          const incomingEdges = liveGraph.getConnectedEdges(cell, {
            incoming: true,
          });
          if (incomingEdges) {
            incomingEdges.forEach((edge) => {
              if (!edge) return;
              if (status === "failed") {
                const cellData = cell.getData();
                const runningStyle = cellData.flowStyleConf?.running || {
                  lineColor: "green",
                  lineType: "dash",
                  lineAnimation: "dashMove",
                  cardBorderColor: "green",
                  errorColor: "red",
                };
                if (runningStyle) {
                  let strokeDasharray =
                    runningStyle.lineType === "dash" ? "5 5" : "0";
                  let style = "";

                  if (runningStyle.lineAnimation === "dashMove") {
                    if (strokeDasharray === "0") strokeDasharray = "5 5";
                    style = "animation: ant-line-flow 30s linear infinite";
                  } else if (runningStyle.lineAnimation === "dotMove") {
                    strokeDasharray = "2 4";
                    style = "animation: ant-line-flow 30s linear infinite";
                  } else if (
                    runningStyle.lineAnimation &&
                    runningStyle.lineAnimation !== "none"
                  ) {
                    if (strokeDasharray === "0") strokeDasharray = "5 5";
                    style = "animation: ant-line-flow 30s linear infinite";
                  }

                  edge.setAttrs({
                    line: {
                      stroke: runningStyle.errorColor,
                      strokeDasharray,
                      style,
                    },
                  });

                  const currentEdgeData = edge.getData?.() as any;
                  edge.setData?.(
                    {
                      ...(currentEdgeData || {}),
                      _runtimeFlowStyle: {
                        state: "error",
                        targetNodeId: nodeId,
                      },
                    },
                    { overwrite: true },
                  );
                }
              } else {
                const flowLineStyle = flowLineStyleRef.current;
                edge.setAttrs({
                  line: {
                    stroke: flowLineStyle?.color || "#A2B1C3",
                    strokeDasharray:
                      flowLineStyle?.lineStyle === "dash" ? "5 5" : "0",
                    style: undefined,
                  },
                });

                const currentEdgeData = edge.getData?.() as any;
                if (currentEdgeData && typeof currentEdgeData === "object") {
                  const { _runtimeFlowStyle, ...rest } = currentEdgeData;
                  edge.setData?.(rest, { overwrite: true });
                }
              }
            });
          }
        }
      };

      const minVisibleMs = 200;
      const elapsed = startedAt ? Date.now() - startedAt : minVisibleMs;
      const delay = Math.max(0, minVisibleMs - elapsed);

      if (delay > 0) {
        const timer = setTimeout(() => {
          applyEnd();
          runningEndTimerRef.current.delete(nodeId);
        }, delay);
        runningEndTimerRef.current.set(nodeId, timer);
      } else {
        applyEnd();
      }
    }
    // Handle error state - apply error color to the node
    else if (type === "node:error") {
      const existingEndTimer = runningEndTimerRef.current.get(nodeId);
      if (existingEndTimer) {
        clearTimeout(existingEndTimer);
        runningEndTimerRef.current.delete(nodeId);
      }
      const startedAt = runningStartAtRef.current.get(nodeId) || 0;
      runningStartAtRef.current.delete(nodeId);
      const endedAt = Date.now();
      const duration = startedAt ? endedAt - startedAt : 0;
      const statusPayload = {
        ...data,
        nodeId,
        status: "failed",
        startTime: startedAt,
        endTime: endedAt,
        duration,
      };

      const liveGraph = graphRef.current;
      if (!liveGraph) {
        onNodeRunStatusChangeRef.current?.(nodeId, "failed", statusPayload);
        return;
      }
      const cell = liveGraph.getCellById(nodeId);
      if (!cell || !cell.isNode()) {
        onNodeRunStatusChangeRef.current?.(nodeId, "failed", statusPayload);
        return;
      }
      if (cell && cell.isNode()) {
        const currentData = cell.getData();

        const currentRuntime = currentData?._runtimeFlowStyle;
        const originalColor =
          currentRuntime?.originalColor ?? currentData?.nodeInfo?.color;
        const originalFlowStyleConf =
          currentRuntime?.originalFlowStyleConf ?? currentData?.flowStyleConf;

        const nextRuntime = currentRuntime || {
          originalColor,
          originalFlowStyleConf,
        };

        // Apply error style to node
        const runningStyle = currentData.flowStyleConf?.running || {
          lineColor: "green",
          lineType: "dash",
          lineAnimation: "dashMove",
          cardBorderColor: "green",
          errorColor: "red",
        };

        const card = originalFlowStyleConf?.card;
        const cardBorder = card?.border;

        let nextCardBorder;
        // Check if border exists and has elements
        if (Array.isArray(cardBorder) && cardBorder.length > 0) {
          nextCardBorder = cardBorder.map((b: any) => ({
            ...b,
            color: runningStyle.errorColor,
            // Force width to be visible if it was 0 or undefined, minimum 2px for error state
            width: Math.max(b.width || 0, 2),
          }));
        } else {
          // Force add a border if none exists
          nextCardBorder = [
            {
              id: basic.uuid(),
              position: "all",
              width: 2,
              color: runningStyle.errorColor,
            },
          ];
        }

        const nextFlowStyleConf = {
          ...originalFlowStyleConf,
          card: {
            ...card,
            border: nextCardBorder,
          },
        };

        cell.setData(
          {
            ...currentData,
            _runtimeFlowStyle: nextRuntime,
            nodeInfo: {
              ...currentData.nodeInfo,
              color: runningStyle.errorColor,
              _originalColor: originalColor,
            },
            flowStyleConf: nextFlowStyleConf,
            runResult: {
              ...(currentData as any)?.runResult,
              ...data,
              nodeId,
              nodeName: currentData?.nodeInfo?.name,
              status: "failed",
              startTime:
                startedAt || (currentData as any)?.runResult?.startTime,
              endTime: endedAt,
              duration,
            },
          },
          { overwrite: true },
        );

        // Force cell to update and re-render
        cell.trigger("change:data", { cell });
        onNodeRunStatusChangeRef.current?.(nodeId, "failed", {
          ...data,
          nodeId,
          nodeName: currentData?.nodeInfo?.name,
          status: "failed",
          startTime: startedAt || (currentData as any)?.runResult?.startTime,
          endTime: endedAt,
          duration,
        });
      }

      // Update incoming edges (connections TO this node)
      if (cell && cell.isNode()) {
        const incomingEdges = graph.getConnectedEdges(cell, { incoming: true });
        if (incomingEdges) {
          incomingEdges.forEach((edge) => {
            if (!edge) return;
            const cellData = cell.getData(); // Get data again in case it changed
            const runningStyle = cellData.flowStyleConf?.running || {
              lineColor: "green",
              lineType: "dash",
              lineAnimation: "dashMove",
              cardBorderColor: "green",
              errorColor: "red",
            };
            if (runningStyle) {
              let strokeDasharray =
                runningStyle.lineType === "dash" ? "5 5" : "0";
              let style = "";

              if (runningStyle.lineAnimation === "dashMove") {
                if (strokeDasharray === "0") strokeDasharray = "5 5";
                style = "animation: ant-line-flow 30s linear infinite";
              } else if (runningStyle.lineAnimation === "dotMove") {
                strokeDasharray = "2 4";
                style = "animation: ant-line-flow 30s linear infinite";
              } else if (
                runningStyle.lineAnimation &&
                runningStyle.lineAnimation !== "none"
              ) {
                if (strokeDasharray === "0") strokeDasharray = "5 5";
                style = "animation: ant-line-flow 30s linear infinite";
              }

              edge.setAttrs({
                line: {
                  stroke: runningStyle.errorColor, // Use error color for edges in error state
                  strokeDasharray,
                  style,
                },
              });

              const currentEdgeData = edge.getData?.() as any;
              edge.setData?.(
                {
                  ...(currentEdgeData || {}),
                  _runtimeFlowStyle: {
                    state: "error",
                    targetNodeId: nodeId,
                  },
                },
                { overwrite: true },
              );
            }
          });
        }
      }
    }
  };

  const previousDataRef = useRef<{
    nodes: Draw.FlowNode[];
    edges: Draw.FlowEdge[];
    flowStyle?: Block.FlowStyle;
    isRunning?: boolean;
  } | null>(null);
  const hoverTimerRef = useRef<Map<string, any>>(new Map());
  const hoveredEdgeIdRef = useRef<string | null>(null);
  // 跟踪最大z-index，用于拖动节点时设置最高层级
  const maxZIndexRef = useRef(10);
  // 存储hover前的原始z-index，用于恢复
  const originalZIndexRef = useRef<Map<string, number>>(new Map());
  const nodesRef = useRef(nodes);
  const onChangeEdgeToDotRef = useRef(onChangeEdgeToDot);
  const longPressTimerRef = useRef<any>(null);
  const dragStateRef = useRef<{
    isDragging: boolean;
    edgeId: string | null;
    initialTarget: any;
    isNewEdge?: boolean;
  }>({
    isDragging: false,
    edgeId: null,
    initialTarget: null,
    isNewEdge: false,
  });

  useEffect(() => {
    nodesRef.current = nodes;
    onChangeEdgeToDotRef.current = onChangeEdgeToDot;
  }, [nodes, onChangeEdgeToDot]);

  const [autoFitRefresh, setAutoFitRefresh] = useSafeState(0);
  useEffect(() => {
    onUpdateZoomRef.current = onUpdateZoom;
    zoomTypeRef.current = zoomType;
    renderNodeContentRef.current = renderNodeContent;
    onAddNodeRef.current = onAddNode;
    onUpdateNodePosRef.current = onUpdateNodePos;
    onDeleteNodeRef.current = onDeleteNode;
    onDeleteEdgeRef.current = onDeleteEdge;
    onAddEdgeRef.current = onAddEdge;
    onCheckConnectionRef.current = onCheckConnection;
    onUpdateNodeNameRef.current = onUpdateNodeName;
    onSelectNodeRef.current = onSelectNode;
    routeTypeRef.current = routeType;
    flowLineStyleRef.current = flowLineStyle;
    onSaveFlowRef.current = onSaveFlow;
    flowIdRef.current = flowId;
  }, [
    onUpdateZoom,
    zoomType,
    renderNodeContent,
    onAddNode,
    onDeleteNode,
    onDeleteEdge,
    onAddEdge,
    onCheckConnection,
    onUpdateNodePos,
    onUpdateNodeName,
    onSelectNode,
    routeType,
    flowLineStyle,
    onSaveFlow,
    flowId,
  ]);

  const stableRenderNodeContent = useCallback(
    (
      i18n: I18nFn,
      node: Draw.FlowNode,
      nodeInfo: T,
      onUpdateNodePos?: (
        nodeId: string,
        x: number,
        y: number,
        w: number,
        h: number,
      ) => void,
    ) => {
      return renderNodeContentRef.current?.(
        i18n,
        node,
        nodeInfo,
        onUpdateNodePos,
      );
    },
    [],
  );

  const stableOnAddNode = useCallback(
    (
      clickPos: UI.Position,
      flowPos: UI.Position,
      triggerNode: Draw.FlowNode,
      triggerNodeInfo: T,
      // 父节点点击添加的点
      triggerDot: Draw.FlowDot,
    ) => {
      onAddNodeRef.current?.(
        clickPos,
        flowPos,
        triggerNode,
        triggerNodeInfo,
        triggerDot,
      );
    },
    [],
  );

  const stableOnDeleteNode = useCallback((nodeId: string) => {
    onDeleteNodeRef.current?.(nodeId);
  }, []);

  const stableOnUpdateNodeName = useCallback((nodeId: string, name: string) => {
    onUpdateNodeNameRef.current?.(nodeId, name);
  }, []);

  const stableOnUpdateNodePos = useCallback(
    (nodeId: string, x: number, y: number, w: number, h: number) => {
      onUpdateNodePosRef.current?.(nodeId, x, y, w, h);
    },
    [],
  );

  const getGraphPos = useCallback((x: number, y: number) => {
    return graphRef.current?.clientToLocal(x, y) || { x: 0, y: 0 };
  }, []);

  const isFlowEdgeListEqual = useCallback(
    (a?: Draw.FlowEdge[], b?: Draw.FlowEdge[]) => {
      if (a === b) return true;
      if (!a || !b) return false;
      if (a.length !== b.length) return false;
      const aMap = new Map(a.map((e) => [e.id, e] as const));
      for (const e of b) {
        const prev = aMap.get(e.id);
        if (!prev) return false;
        if (
          prev.fromId !== e.fromId ||
          prev.toId !== e.toId ||
          prev.startDotId !== e.startDotId ||
          prev.endDotId !== e.endDotId ||
          prev.hoverColor !== e.hoverColor ||
          prev.deletable !== e.deletable
        ) {
          return false;
        }
      }
      return true;
    },
    [],
  );

  useEffect(() => {
    if (!containerRef.current) return;
    if (graphRef.current) return;

    const graph = new Graph({
      container: containerRef.current,
      grid: true,
      panning: true,
      mousewheel: {
        enabled: true,
        minScale: zoomMin ? zoomMin / 100 : 0.01,
        maxScale: zoomMax ? zoomMax / 100 : 16,
      },
      scaling: {
        min: zoomMin ? zoomMin / 100 : 0.01,
        max: zoomMax ? zoomMax / 100 : 16,
      },
      background: {
        color: "transparent",
      },
      connecting: {
        validateConnection: () => {
          return !isRunningRef.current;
        },
        router:
          routeTypeRef.current === "manhattan"
            ? {
                name: "manhattan",
                args: { padding: 30 },
              }
            : "normal",
        connector: {
          name:
            routeTypeRef.current === "manhattan" ? "rounded" : "smart-smooth",
          args:
            routeTypeRef.current === "manhattan"
              ? {
                  radius: 8,
                }
              : undefined,
        },
        anchor: "center",
        connectionPoint: "anchor",
        allowBlank: false,
        snap: {
          radius: 20,
        },
        createEdge() {
          const { color, lineStyle } = flowLineStyleRef.current || {};
          return new Shape.Edge({
            attrs: {
              line: {
                stroke: color || "#A2B1C3",
                strokeWidth: 2,
                strokeDasharray: lineStyle === "dash" ? "5 5" : "0",
                targetMarker: {
                  name: "block",
                  width: 12,
                  height: 8,
                },
              },
            },
          });
        },
      },
    });

    const removeEdgeToolsById = (edgeId: string) => {
      const cell = graph.getCellById(edgeId);
      if (!cell || !cell.isEdge()) return;
      cell.removeTools();
      const view = graph.findViewByCell(cell);
      (view as any)?.removeTools?.();
    };

    const clearHoveredEdgeTools = () => {
      const edgeId = hoveredEdgeIdRef.current;
      if (!edgeId) return;
      removeEdgeToolsById(edgeId);
      hoveredEdgeIdRef.current = null;
    };

    graph.on("edge:mouseenter", ({ edge }) => {
      if (dragStateRef.current.isDragging) return;
      if (isRunningRef.current) return;

      if (hoveredEdgeIdRef.current && hoveredEdgeIdRef.current !== edge.id) {
        removeEdgeToolsById(hoveredEdgeIdRef.current);
      }
      hoveredEdgeIdRef.current = edge.id;

      edge.toFront();
      const {
        hoverColor: globalHoverColor,
        hoverStyle,
        lineStyle,
      } = flowLineStyleRef.current || {};
      const edgeData = edge.getData();
      const hoverColor = edgeData?.hoverColor || globalHoverColor;

      const attrs = edge.getAttrs();
      const newAttrs = { ...attrs };

      if (hoverColor) {
        newAttrs.line = { ...newAttrs.line, stroke: hoverColor };
      }

      if (hoverStyle) {
        if (hoverStyle === "none") {
          // none-时连线样式和lineStyle保持一致
        } else {
          const dash = hoverStyle === "dash" ? "5 5" : "0";
          newAttrs.line = { ...newAttrs.line, strokeDasharray: dash };
        }
      }
      edge.setAttrs(newAttrs);

      // 清除可能存在的定时器
      if (hoverTimerRef.current.has(edge.id)) {
        clearTimeout(hoverTimerRef.current.get(edge.id));
        hoverTimerRef.current.delete(edge.id);
      }

      // 延迟添加工具，避免与setAttrs冲突
      const timer = setTimeout(() => {
        if (isRunningRef.current) return;
        edge.removeTools();
        edge.addTools([
          {
            name: "button",
            args: {
              markup: [
                {
                  tagName: "circle",
                  selector: "button",
                  attrs: {
                    r: 8,
                    stroke: "#1890ff",
                    strokeWidth: 1,
                    fill: "#fff",
                    cursor: "pointer",
                  },
                },
                {
                  tagName: "path",
                  selector: "icon",
                  attrs: {
                    d: "M -4 0 L 4 0 M 0 -4 L 0 4",
                    stroke: "#1890ff",
                    strokeWidth: 2,
                    fill: "none",
                    pointerEvents: "none",
                  },
                },
              ],
              distance: "55%",
              offset: { x: 0, y: 0 },
              onClick({ view, e }: any) {
                e.stopPropagation();
                e.preventDefault();
                const edge = view.cell;
                const sourceNode = edge.getSourceNode();
                const edgeData = edge.getData();
                const startDotId = edgeData?.startDotId;
                const nodeInfo = sourceNode?.getData()?.nodeInfo;
                const triggerDot = nodeInfo?.dots?.find(
                  (d: any) => d.id === startDotId,
                );
                const edgeTriggerDot = triggerDot
                  ? { ...triggerDot, id: `edge:${edge.id}` }
                  : ({ id: `edge:${edge.id}` } as any);

                const clientX = e.clientX;
                const clientY = e.clientY;
                const p = graph.clientToLocal(clientX, clientY);

                // 延迟执行，防止触发useClickAway导致弹框关闭
                const timer = setTimeout(() => {
                  onAddNodeRef.current?.(
                    { x: clientX, y: clientY },
                    { x: p.x, y: p.y },
                    nodeInfo,
                    nodeInfo,
                    edgeTriggerDot,
                  );
                  clearTimeout(timer);
                }, 200);
              },
            },
          },
          {
            name: "button",
            args: {
              markup: [
                {
                  tagName: "circle",
                  selector: "button",
                  attrs: {
                    r: 8,
                    stroke: "#ff4d4f",
                    strokeWidth: 1,
                    fill: "#fff",
                    cursor: "pointer",
                  },
                },
                {
                  tagName: "path",
                  selector: "icon",
                  attrs: {
                    d: "M -4 0 L 4 0",
                    stroke: "#ff4d4f",
                    strokeWidth: 2,
                    fill: "none",
                    pointerEvents: "none",
                  },
                },
              ],
              distance: "45%",
              offset: { x: 0, y: 0 },
              onClick({ view }: any) {
                const edge = view.cell;
                onDeleteEdgeRef.current?.(edge.id);
                // Remove the edge from the graph immediately to update the UI
                graph.removeEdge(edge.id);
              },
            },
          },
        ]);
        hoverTimerRef.current.delete(edge.id);
      }, 50);
      hoverTimerRef.current.set(edge.id, timer);
    });

    graph.on("edge:mouseleave", ({ edge }) => {
      if (isRunningRef.current) return;
      // 如果鼠标移出，清除定时器，避免工具被添加
      const existingTimer = hoverTimerRef.current.get(edge.id);
      if (existingTimer) {
        clearTimeout(existingTimer);
        hoverTimerRef.current.delete(edge.id);
      }

      const { color, lineStyle } = flowLineStyleRef.current || {};
      const attrs = edge.getAttrs();
      const newAttrs = { ...attrs };

      // 恢复默认颜色
      newAttrs.line = { ...newAttrs.line, stroke: color || "#A2B1C3" };
      // 恢复默认样式
      const dash = lineStyle === "dash" ? "5 5" : "0";
      newAttrs.line = { ...newAttrs.line, strokeDasharray: dash };

      removeEdgeToolsById(edge.id);
      if (hoveredEdgeIdRef.current === edge.id) {
        hoveredEdgeIdRef.current = null;
      }
      // 恢复连线层级
      edge.setZIndex(1);

      const resetTimer = setTimeout(() => {
        edge.setAttrs(newAttrs);
        hoverTimerRef.current.delete(edge.id);
      }, 50);
      hoverTimerRef.current.set(edge.id, resetTimer);
    });

    graph.on("node:mouseenter", ({ node }) => {
      if (isRunningRef.current) return;
      clearHoveredEdgeTools();

      // 移除hover时的层级调整，因为它会导致DOM重排，从而打断CSS hover状态
      // const currentZIndex = node.getZIndex() || 10;
      // originalZIndexRef.current.set(node.id, currentZIndex);

      // // 提升节点层级（在当前基础上加大偏移量确保在最上层）
      // node.setZIndex(currentZIndex + 1000);

      // // 提升与该节点相关的所有连线层级
      // const connectedEdges = graph.getConnectedEdges(node);
      // connectedEdges.forEach((edge) => {
      //   const edgeCurrentZIndex = edge.getZIndex() || 1;
      //   originalZIndexRef.current.set(edge.id, edgeCurrentZIndex);
      //   // 连线层级比节点低1，但高于其他非hover元素
      //   edge.setZIndex(currentZIndex + 999);
      // });
    });

    const handleContainerPointerOver = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const dotEl = target.closest?.("[data-dot-type]");
      if (dotEl) {
        clearHoveredEdgeTools();
      }
    };
    containerRef.current?.addEventListener(
      "pointerover",
      handleContainerPointerOver,
      true,
    );

    graph.on("node:mouseleave", ({ node }) => {
      if (isRunningRef.current) return;
      // 移除hover时的层级恢复
      // // 恢复节点原始层级
      // const originalZIndex = originalZIndexRef.current.get(node.id) || 10;
      // node.setZIndex(originalZIndex);
      // originalZIndexRef.current.delete(node.id);

      // // 非hover状态下，连线层级始终低于所有节点，恢复为1
      // const connectedEdges = graph.getConnectedEdges(node);
      // connectedEdges.forEach((edge) => {
      //   edge.setZIndex(1);
      //   originalZIndexRef.current.delete(edge.id);
      // });
    });

    graph.on("node:move", ({ node }) => {
      // 拖动节点时，设置为所有节点中最高层级
      if (isRunningRef.current) return;
      // 背景板节点层级始终保持最低，拖动时不提升
      if (node.getData()?.nodeInfo?.type === "backdrop") return;
      maxZIndexRef.current += 10;
      const newNodeZIndex = maxZIndexRef.current;
      node.setZIndex(newNodeZIndex);

      // 更新originalZIndexRef，这样mouseleave时恢复到新的基础层级
      originalZIndexRef.current.set(node.id, newNodeZIndex);

      // 非hover状态下，连线层级始终低于所有节点，保持为1
      // 不更新连线层级，让它们保持在节点下方
    });

    graph.on("node:moved", (args: any) => {
      const { node } = args;
      const { x, y } = node.getPosition();
      const { width, height } = node.getSize();
      onUpdateNodePosRef.current?.(node.id, x, y, width, height);
    });

    graph.on("node:resized", (args: any) => {
      const { node } = args;
      const { x, y } = node.getPosition();
      const { width, height } = node.getSize();
      onUpdateNodePosRef.current?.(node.id, x, y, width, height);
    });

    graph.on("scale", ({ sx }) => {
      const nextZoom = Math.round(sx * 100);
      viewZoomRef.current = nextZoom;
      setViewZoom(nextZoom);
      // 自适应缩放随容器计算，打开文件时不算用户修改
      if (zoomTypeRef.current === "custom") {
        onUpdateZoomRef.current?.(nextZoom);
      }
    });

    graphRef.current = graph;
    setGraphInstance(graph);
    previousDataRef.current = null;

    return () => {
      const g = graphRef.current;
      graphRef.current = null;
      setGraphInstance(null);
      containerRef.current?.removeEventListener(
        "pointerover",
        handleContainerPointerOver,
        true,
      );
      // Defer dispose to avoid "synchronously unmount a root while React was already rendering" warning
      const timer = setTimeout(() => {
        g?.dispose();
        clearTimeout(timer);
      }, 0);
    };
  }, []);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;

    const findTargetDot = (clientX: number, clientY: number) => {
      const container = containerRef.current || document;
      const dots = container.querySelectorAll('[data-dot-type="to"]');
      const THRESHOLD = 40;
      let closestDist = Infinity;
      let candidate: { nodeId: string; dotId: string } | null = null;

      dots.forEach((dotEl) => {
        const rect = dotEl.getBoundingClientRect();
        const dotX = rect.left + rect.width / 2;
        const dotY = rect.top + rect.height / 2;

        const dist = Math.sqrt(
          Math.pow(clientX - dotX, 2) + Math.pow(clientY - dotY, 2),
        );

        if (dist < THRESHOLD && dist < closestDist) {
          closestDist = dist;
          const nodeId = dotEl.getAttribute("data-node-id");
          const dotId = dotEl.getAttribute("data-dot-id");
          if (nodeId && dotId) {
            candidate = { nodeId, dotId };
          }
        }
      });
      return candidate;
    };

    const setEdgePointerEvents = (edgeId: string, pointerEvents: string) => {
      const edge = graph.getCellById(edgeId);
      if (edge && edge.isEdge()) {
        const view = graph.findViewByCell(edge);
        if (view && view.container) {
          (view.container as HTMLElement).style.pointerEvents = pointerEvents;
        }
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!dragStateRef.current.isDragging || !dragStateRef.current.edgeId)
        return;
      if (isRunningRef.current) return;
      e.stopPropagation();
      e.preventDefault();
      const point = graph.clientToLocal(e.clientX, e.clientY);
      const edge = graph.getCellById(dragStateRef.current.edgeId);
      if (edge && edge.isEdge()) {
        edge.setTarget(point);

        // 拖拽过程中检测连接是否合法
        const target = findTargetDot(e.clientX, e.clientY);
        const { color } = flowLineStyleRef.current || {};
        const defaultColor = color || "#A2B1C3";

        if (target) {
          const edgeData = edge.getData();
          const startDotId = edgeData?.startDotId;
          const sourceNode = edge.getSourceNode();
          if (sourceNode && startDotId) {
            const isValid =
              onCheckConnectionRef.current?.(
                sourceNode.id,
                startDotId,
                target.nodeId,
                target.dotId,
              ) ?? true;
            edge.setAttrByPath(
              "line/stroke",
              isValid ? defaultColor : "#ff4d4f",
            );
          }
        } else {
          edge.setAttrByPath("line/stroke", defaultColor);
        }
      }
    };

    const resetDrag = () => {
      if (graph) {
        graph.enablePanning();
        graph.unlockScroller();
        if (graph.options) {
          graph.options.interacting = !isRunningRef.current;
        }
      }
      const edgeId = dragStateRef.current.edgeId;
      if (edgeId) {
        setEdgePointerEvents(edgeId, "auto");
      }

      dragStateRef.current = {
        isDragging: false,
        edgeId: null,
        initialTarget: null,
      };
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (!dragStateRef.current.isDragging) return;

      document.removeEventListener("mousemove", handleMouseMove, true);
      document.removeEventListener("mouseup", handleMouseUp, true);

      const edgeId = dragStateRef.current.edgeId;
      if (!edgeId) {
        setTimeout(resetDrag, 50);
        return;
      }

      const edge = graph.getCellById(edgeId);
      if (!edge || !edge.isEdge()) {
        setTimeout(resetDrag, 50);
        return;
      }

      const isNewEdge = dragStateRef.current.isNewEdge;
      const target = findTargetDot(e.clientX, e.clientY);
      if (isNewEdge) {
        if (target) {
          const edgeData = edge.getData();
          const startDotId = edgeData?.startDotId;
          const sourceNode = edge.getSourceNode();
          if (sourceNode && startDotId) {
            graph.removeCell(edge);

            const isValid =
              onCheckConnectionRef.current?.(
                sourceNode.id,
                startDotId,
                target.nodeId,
                target.dotId,
              ) ?? true;

            if (isValid) {
              onAddEdgeRef.current?.(
                sourceNode.id,
                startDotId,
                target.nodeId,
                target.dotId,
              );
            }
          }
        } else {
          graph.removeCell(edge);
        }
      } else {
        if (target) {
          const edgeData = edge.getData();
          const startDotId = edgeData?.startDotId;
          const sourceNode = edge.getSourceNode();
          const isValid =
            sourceNode && startDotId
              ? (onCheckConnectionRef.current?.(
                  sourceNode.id,
                  startDotId,
                  target.nodeId,
                  target.dotId,
                ) ?? true)
              : true;

          if (isValid) {
            // Update the edge target in the graph
            edge.setTarget({
              cell: target.nodeId,
              anchor: {
                name: "center",
                args: getAnchorArgs("left"),
              },
            });

            // Call the callback to update the data
            onChangeEdgeToDotRef.current?.(
              edge.id,
              target.nodeId,
              target.dotId,
            );
          } else {
            edge.setTarget(dragStateRef.current.initialTarget);
          }
        } else {
          edge.setTarget(dragStateRef.current.initialTarget);
        }
      }

      setTimeout(resetDrag, 50);
    };

    const onEdgeMouseDown = ({ edge, e }: any) => {
      if (isRunningRef.current) return;
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
      }

      const timer = setTimeout(() => {
        graph.disablePanning();
        edge.removeTools();
        if (hoverTimerRef.current.has(edge.id)) {
          clearTimeout(hoverTimerRef.current.get(edge.id));
          hoverTimerRef.current.delete(edge.id);
        }

        setEdgePointerEvents(edge.id, "none");

        dragStateRef.current = {
          isDragging: true,
          edgeId: edge.id,
          initialTarget: edge.getTarget(),
        };
        document.addEventListener("mousemove", handleMouseMove, true);
        document.addEventListener("mouseup", handleMouseUp, true);
      }, 500);

      longPressTimerRef.current = timer;

      const cancelTimer = () => {
        if (!dragStateRef.current.isDragging) {
          clearTimeout(timer);
        }
        document.removeEventListener("mouseup", cancelTimer);
      };
      document.addEventListener("mouseup", cancelTimer);
    };

    const onNodeMouseDown = ({ node, e }: any) => {
      if (isRunningRef.current) return;
      const target = e.target as HTMLElement;
      let dotEl: HTMLElement | null = target;
      while (
        dotEl &&
        !dotEl.getAttribute("data-dot-type") &&
        dotEl !== e.currentTarget
      ) {
        dotEl = dotEl.parentElement as HTMLElement;
      }

      const dotType = dotEl?.getAttribute("data-dot-type");
      const dotId = dotEl?.getAttribute("data-dot-id");

      if (dotType === "from" && dotId) {
        if (longPressTimerRef.current) {
          clearTimeout(longPressTimerRef.current);
        }

        const timer = setTimeout(() => {
          graph.disablePanning();
          // 暂时禁用所有交互，防止节点被拖拽
          graph.lockScroller();
          if (graph.options) {
            graph.options.interacting = false;
          }
          const { x, y } = graph.clientToLocal(e.clientX, e.clientY);

          const nodeData = node.getData();
          const dot = nodeData?.nodeInfo?.dots?.find(
            (d: any) => d.id === dotId,
          );
          const sourcePos = dot?.position || "bottom";
          const { width: nodeW, height: nodeH } = node.getSize();

          const { color, lineStyle } = flowLineStyleRef.current || {};

          const edge = graph.createEdge({
            shape: "edge",
            attrs: {
              line: {
                stroke: color || "#A2B1C3",
                strokeWidth: 2,
                strokeDasharray: lineStyle === "dash" ? "5 5" : "0",
                targetMarker: {
                  name: "block",
                  width: 12,
                  height: 8,
                },
              },
            },
            source: {
              cell: node.id,
              anchor: {
                name: sourcePos,
                args: getAnchorArgs(sourcePos, {
                  nodeId: node.id,
                  dotId,
                  nodeW,
                  nodeH,
                }),
              },
            },
            target: { x, y },
            data: {
              startDotId: dotId,
            },
            connector: {
              name:
                routeTypeRef.current === "manhattan"
                  ? "rounded"
                  : "smart-smooth",
              args: {
                sourcePos: sourcePos,
              },
            },
          });

          graph.addCell(edge);
          setEdgePointerEvents(edge.id, "none");

          dragStateRef.current = {
            isDragging: true,
            edgeId: edge.id,
            initialTarget: { x, y },
            isNewEdge: true,
          };

          document.addEventListener("mousemove", handleMouseMove, true);
          document.addEventListener("mouseup", handleMouseUp, true);
        }, 500);

        longPressTimerRef.current = timer;

        const cancelTimer = () => {
          if (!dragStateRef.current.isDragging) {
            clearTimeout(timer);
          }
          document.removeEventListener("mouseup", cancelTimer);
        };
        document.addEventListener("mouseup", cancelTimer);
      }
    };

    const onNodeClick = ({ node, e }: any) => {
      if (isRunningRef.current) return;
      const target = e.target as HTMLElement;

      // Check if click should be prevented (e.g. RunLogBtn)
      let preventEl: HTMLElement | null = target;
      while (preventEl && preventEl !== e.currentTarget) {
        if (preventEl.getAttribute("data-prevent-node-click")) {
          return;
        }
        preventEl = preventEl.parentElement as HTMLElement;
      }

      let dotEl: HTMLElement | null = target;
      while (
        dotEl &&
        !dotEl.getAttribute("data-dot-id") &&
        dotEl !== e.currentTarget
      ) {
        dotEl = dotEl.parentElement as HTMLElement;
      }

      if (dotEl?.getAttribute("data-dot-id")) {
        return;
      }

      // 点击节点时，提升层级
      maxZIndexRef.current += 10;
      const newNodeZIndex = maxZIndexRef.current;
      node.setZIndex(newNodeZIndex);
      originalZIndexRef.current.set(node.id, newNodeZIndex);

      // 提升与该节点相关的所有连线层级
      const connectedEdges = graph.getConnectedEdges(node);
      connectedEdges.forEach((edge) => {
        const edgeZIndex = newNodeZIndex - 1;
        originalZIndexRef.current.set(edge.id, edgeZIndex);
        edge.setZIndex(edgeZIndex);
      });

      onSelectNodeRef.current?.(node.id);
    };

    const onBlankClick = () => {
      onBlankClickRef.current?.();
    };

    graph.on("edge:mousedown", onEdgeMouseDown);
    graph.on("node:mousedown", onNodeMouseDown);
    graph.on("node:click", onNodeClick);
    graph.on("blank:click", onBlankClick);

    return () => {
      graph.off("edge:mousedown", onEdgeMouseDown);
      graph.off("node:mousedown", onNodeMouseDown);
      graph.off("node:click", onNodeClick);
      graph.off("blank:click", onBlankClick);
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      document.removeEventListener("mousemove", handleMouseMove, true);
      document.removeEventListener("mouseup", handleMouseUp, true);
      // Defer dispose to avoid "synchronously unmount a root while React was already rendering" warning
      setTimeout(() => {
        graph.dispose();
      }, 0);
      graphRef.current = null;
      setGraphInstance(null);
      // Prevent side effects during deferred disposal
      onUpdateNodePosRef.current = undefined;
    };
  }, []);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;

    // 动态更新连接线配置
    graph.options.connecting.router =
      routeType === "manhattan"
        ? {
            name: "manhattan",
            args: { padding: 30 },
          }
        : "normal";
    graph.options.connecting.connector =
      routeType === "manhattan"
        ? { name: "rounded", args: { radius: 8 } }
        : { name: "smart-smooth", args: undefined };

    // 强制触发更新
    previousDataRef.current = null;
  }, [routeType]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;
    graph.resize(width, height);
  }, [width, height, graphInstance]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;
    if (zoomType === "auto") return;
    const currentZoom = graph.zoom();
    const targetZoom = zoom / 100;
    if (Math.abs(targetZoom - currentZoom) > 0.001) {
      graph.zoomTo(targetZoom);
    }
  }, [zoom, zoomType, graphInstance]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;

    if (
      previousDataRef.current &&
      isEqual(previousDataRef.current.nodes, nodes) &&
      isFlowEdgeListEqual(previousDataRef.current.edges, edges) &&
      isEqual(previousDataRef.current.flowStyle, flowStyle) &&
      previousDataRef.current.isRunning === isRunning
    ) {
      return;
    }
    previousDataRef.current = {
      nodes: [...nodes],
      edges: [...edges],
      flowStyle,
      isRunning,
    };

    const x6Nodes = nodes.map((node) => ({
      id: node.id,
      shape: "fat-node",
      x: node.x,
      y: node.y,
      width: node.w || 280,
      height: node.h || 140,
      // 背景板节点层级保持所有节点中最低(高于连线层级1)
      zIndex: node.type === "backdrop" ? 2 : 10,
      data: {
        nodeInfo: node,
        renderNodeContent: stableRenderNodeContent,
        onAddNode: stableOnAddNode,
        onDeleteNode: stableOnDeleteNode,
        onUpdateNodeName: stableOnUpdateNodeName,
        onUpdateNodePos: stableOnUpdateNodePos,
        onDotPosUpdate: (nodeId: string, dotId: string) => {
          const graph = graphRef.current;
          if (!graph) return;
          const cell = graph.getCellById(nodeId);
          if (!cell || !cell.isNode()) return;

          const { width, height } = cell.getSize();
          const data = cell.getData();
          const nodeInfo = data.nodeInfo;

          const edges = graph.getConnectedEdges(cell);

          edges.forEach((edge) => {
            const edgeData = edge.getData();
            // Check Source
            if (
              edge.getSourceCellId() === nodeId &&
              edgeData?.startDotId === dotId
            ) {
              const dot = nodeInfo.dots?.find((d: any) => d.id === dotId);
              const pos = dot?.position || "right";
              const args = getAnchorArgs(pos, {
                nodeId,
                dotId,
                nodeW: width,
                nodeH: height,
              });
              edge.setSource({
                ...edge.getSource(),
                anchor: { name: pos, args },
              });
            }

            // Check Target
            if (
              edge.getTargetCellId() === nodeId &&
              edgeData?.endDotId === dotId
            ) {
              const dot = nodeInfo.dots?.find((d: any) => d.id === dotId);
              const pos = dot?.position || "left";
              const args = getAnchorArgs(pos, {
                nodeId,
                dotId,
                nodeW: width,
                nodeH: height,
              });
              edge.setTarget({
                ...edge.getTarget(),
                anchor: { name: pos, args },
              });
            }
          });
        },
        getGraphPos,
        i18n: i18n,
        isRunning: isRunning,
        onShowLog: onShowLogRef.current,
        flowStyleConf: {
          ...flowStyle,
          running: flowStyle?.running || {
            lineColor: "green",
            lineType: "dash",
            lineAnimation: "dashMove",
            cardBorderColor: "green",
          },
        },
        // runResult will be populated by parent component if available
        ...("runResult" in node ? { runResult: (node as any).runResult } : {}),
      },
    }));

    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const x6Edges = edges.map((e) => {
      const sourceNode = nodeMap.get(e.fromId);
      const targetNode = nodeMap.get(e.toId);
      const startDot = sourceNode?.dots.find((d) => d.id === e.startDotId);
      const endDot = targetNode?.dots.find((d) => d.id === e.endDotId);
      const startPos = startDot?.position || "right";
      const endPos = endDot?.position || "left";
      const sourceW = sourceNode?.w || 280;
      const sourceH = sourceNode?.h || 140;
      const targetW = targetNode?.w || 280;
      const targetH = targetNode?.h || 140;
      return {
        id: e.id,
        zIndex: 1,
        data: e,
        source: {
          cell: e.fromId,
          anchor: {
            name: startPos,
            args: getAnchorArgs(startPos, {
              nodeId: e.fromId,
              dotId: e.startDotId,
              nodeW: sourceW,
              nodeH: sourceH,
            }),
          },
        },
        target: {
          cell: e.toId,
          anchor: {
            name: endPos,
            args: getAnchorArgs(endPos, {
              nodeId: e.toId,
              dotId: e.endDotId,
              nodeW: targetW,
              nodeH: targetH,
            }),
          },
        },
        router:
          routeType === "manhattan"
            ? {
                name: "manhattan",
                args: {
                  startDirections: [startPos],
                  endDirections: [endPos],
                  padding: 30,
                },
              }
            : "normal",
        connector:
          routeType === "manhattan"
            ? {
                name: "rounded",
                args: { radius: 8 },
              }
            : {
                name: "smart-smooth",
                args: {
                  sourcePos: startPos,
                  targetPos: endPos,
                },
              },
        attrs: {
          line: {
            stroke: flowLineStyle?.color || "#A2B1C3",
            strokeDasharray: flowLineStyle?.lineStyle === "dash" ? "5 5" : "0",
          },
        },
      };
    });

    // 增量更新，避免全量重绘
    graph.batchUpdate(() => {
      const existingNodes = graph.getNodes();
      const existingNodeMap = new Map(existingNodes.map((n) => [n.id, n]));
      const newNodesMap = new Map(x6Nodes.map((n) => [n.id, n]));

      // 删除不存在的节点
      existingNodes.forEach((n) => {
        if (!newNodesMap.has(n.id)) {
          graph.removeNode(n.id);
        }
      });

      // 添加或更新节点
      x6Nodes.forEach((n) => {
        const existingNode = existingNodeMap.get(n.id);
        if (existingNode) {
          // 更新位置和大小
          const currentPos = existingNode.getPosition();
          if (currentPos.x !== n.x || currentPos.y !== n.y) {
            existingNode.setPosition(n.x, n.y);
          }
          const currentSize = existingNode.getSize();
          if (
            currentSize.width !== n.width ||
            currentSize.height !== n.height
          ) {
            existingNode.resize(n.width, n.height);
          }
          const expectedZIndex =
            (n.data as any)?.nodeInfo?.type === "backdrop" ? 2 : 10;
          if (existingNode.getZIndex() !== expectedZIndex) {
            existingNode.setZIndex(expectedZIndex);
          }

          // 更新数据
          const currentData = existingNode.getData();
          const nextData = n.data as any;
          const isRuntimeRunning = !!(currentData as any)?._runtimeFlowStyle;

          const shouldUpdateData =
            !isEqual(currentData?.nodeInfo, nextData?.nodeInfo) ||
            !isEqual(
              (currentData as any)?.flowStyleConf,
              nextData?.flowStyleConf,
            ) ||
            currentData?.isRunning !== nextData?.isRunning;

          if (shouldUpdateData) {
            const nextRunResult =
              (nextData as any)?.runResult ?? (currentData as any)?.runResult;
            const nextStatus = nextRunResult?.status;

            const baseFlowStyleConf =
              (currentData as any)?.flowStyleConf ?? nextData?.flowStyleConf;
            const baseNodeInfo = {
              ...((currentData as any)?.nodeInfo || {}),
              ...(nextData?.nodeInfo || {}),
            };
            const runningStyle = baseFlowStyleConf?.running || {
              lineColor: "green",
              lineType: "dash",
              lineAnimation: "dashMove",
              cardBorderColor: "green",
              errorColor: "red",
            };

            const runtime = (currentData as any)?._runtimeFlowStyle;
            const originalColor = runtime?.originalColor ?? baseNodeInfo?.color;
            const originalFlowStyleConf =
              runtime?.originalFlowStyleConf ?? baseFlowStyleConf;

            const applyBorderColor = (color: string) => {
              const card = originalFlowStyleConf?.card;
              const cardBorder = card?.border;
              if (Array.isArray(cardBorder) && cardBorder.length > 0) {
                return cardBorder.map((b: any) => ({
                  ...b,
                  color,
                  width: Math.max(b.width || 0, 2),
                }));
              }
              return [
                {
                  id: basic.uuid(),
                  position: "all",
                  width: 2,
                  color,
                },
              ];
            };

            if (nextStatus === "running" || nextStatus === "failed") {
              const color =
                nextStatus === "failed"
                  ? runningStyle.errorColor
                  : runningStyle.cardBorderColor;
              const nextRuntime = runtime || {
                originalColor,
                originalFlowStyleConf,
              };
              const nextFlowStyleConf = {
                ...originalFlowStyleConf,
                card: {
                  ...(originalFlowStyleConf?.card || {}),
                  border: applyBorderColor(color),
                },
              };
              existingNode.setData(
                {
                  ...nextData,
                  _runtimeFlowStyle: nextRuntime,
                  nodeInfo: {
                    ...baseNodeInfo,
                    color,
                    _originalColor: originalColor,
                  },
                  flowStyleConf: nextFlowStyleConf,
                  runResult: nextRunResult,
                },
                { overwrite: true },
              );

              // Update incoming edges
              const incomingEdges = graph.getConnectedEdges(existingNode, {
                incoming: true,
              });
              if (incomingEdges) {
                incomingEdges.forEach((edge) => {
                  if (!edge) return;
                  let strokeDasharray =
                    runningStyle.lineType === "dash" ? "5 5" : "0";
                  let style = "";

                  if (runningStyle.lineAnimation === "dashMove") {
                    if (strokeDasharray === "0") strokeDasharray = "5 5";
                    style = "animation: ant-line-flow 30s linear infinite";
                  } else if (runningStyle.lineAnimation === "dotMove") {
                    strokeDasharray = "2 4";
                    style = "animation: ant-line-flow 30s linear infinite";
                  } else if (
                    runningStyle.lineAnimation &&
                    runningStyle.lineAnimation !== "none"
                  ) {
                    if (strokeDasharray === "0") strokeDasharray = "5 5";
                    style = "animation: ant-line-flow 30s linear infinite";
                  }

                  edge.setAttrs({
                    line: {
                      stroke:
                        nextStatus === "failed"
                          ? runningStyle.errorColor
                          : runningStyle.lineColor,
                      strokeDasharray,
                      style,
                    },
                  });

                  const currentEdgeData = edge.getData?.() as any;
                  edge.setData?.(
                    {
                      ...(currentEdgeData || {}),
                      _runtimeFlowStyle: {
                        state: nextStatus === "failed" ? "error" : "running",
                        targetNodeId: existingNode.id,
                      },
                    },
                    { overwrite: true },
                  );
                });
              }
            } else if (nextStatus === "success") {
              // Reset incoming edges
              const incomingEdges = graph.getConnectedEdges(existingNode, {
                incoming: true,
              });
              if (incomingEdges) {
                const flowLineStyle = flowLineStyleRef.current;
                incomingEdges.forEach((edge) => {
                  edge.setAttrs({
                    line: {
                      stroke: flowLineStyle?.color || "#A2B1C3",
                      strokeDasharray:
                        flowLineStyle?.lineStyle === "dash" ? "5 5" : "0",
                      style: undefined,
                    },
                  });

                  const currentEdgeData = edge.getData?.() as any;
                  if (currentEdgeData && typeof currentEdgeData === "object") {
                    const { _runtimeFlowStyle, ...rest } = currentEdgeData;
                    edge.setData?.(rest, { overwrite: true });
                  }
                });
              }

              if (runtime) {
                existingNode.setData(
                  {
                    ...nextData,
                    _runtimeFlowStyle: undefined,
                    nodeInfo: {
                      ...baseNodeInfo,
                      color: originalColor ?? baseNodeInfo?.color,
                      _originalColor: undefined,
                    },
                    flowStyleConf: originalFlowStyleConf ?? baseFlowStyleConf,
                    runResult: nextRunResult,
                  },
                  { overwrite: true },
                );
              } else {
                existingNode.setData(
                  {
                    ...nextData,
                    runResult: nextRunResult,
                  },
                  { overwrite: true },
                );
              }
            } else if (isRuntimeRunning) {
              const currentNodeInfo = (currentData as any)?.nodeInfo;
              existingNode.setData(
                {
                  ...nextData,
                  _runtimeFlowStyle: runtime,
                  nodeInfo: {
                    ...nextData?.nodeInfo,
                    color: currentNodeInfo?.color ?? nextData?.nodeInfo?.color,
                    _originalColor:
                      currentNodeInfo?._originalColor ??
                      nextData?.nodeInfo?._originalColor,
                  },
                  flowStyleConf: baseFlowStyleConf,
                  runResult: nextRunResult,
                },
                { overwrite: true },
              );
            } else {
              existingNode.setData(
                {
                  ...nextData,
                  runResult: nextRunResult,
                },
                { overwrite: true },
              );
            }
          }
        } else {
          graph.addNode(n);
        }
      });

      // 处理连线
      const existingEdges = graph.getEdges();
      const existingEdgeMap = new Map(existingEdges.map((e) => [e.id, e]));
      const newEdgesMap = new Map(x6Edges.map((e) => [e.id, e]));

      existingEdges.forEach((e) => {
        if (!newEdgesMap.has(e.id)) {
          graph.removeEdge(e.id);
        }
      });

      x6Edges.forEach((e) => {
        const existingEdge = existingEdgeMap.get(e.id);
        if (existingEdge) {
          const edgeData = existingEdge.getData?.() as any;
          const isRuntimeRunning = !!edgeData?._runtimeFlowStyle;
          // 如果起点或终点发生变化，更新连接点
          if (!isEqual(existingEdge.getSource(), e.source)) {
            existingEdge.setSource(e.source);
          }
          if (!isEqual(existingEdge.getTarget(), e.target)) {
            existingEdge.setTarget(e.target);
          }

          // 更新其他属性
          if (!isRuntimeRunning && !isEqual(existingEdge.getAttrs(), e.attrs)) {
            existingEdge.setAttrs(e.attrs);
          }
          if (!isEqual(existingEdge.getConnector(), e.connector)) {
            existingEdge.setConnector(e.connector);
          }
          if (!isEqual(existingEdge.getRouter(), e.router)) {
            existingEdge.setRouter(e.router as any);
          }
          if (existingEdge.getZIndex() !== 1) {
            existingEdge.setZIndex(1);
          }
        } else {
          graph.addEdge(e);
          // 确保新添加的边线有正确的z-index
          const newEdge = graph.getCellById(e.id);
          if (newEdge && newEdge.isEdge()) {
            newEdge.setZIndex(1);
          }
        }
      });
    });
  }, [
    nodes,
    edges,
    routeType,
    stableRenderNodeContent,
    stableOnAddNode,
    stableOnUpdateNodePos,
    getGraphPos,
    isFlowEdgeListEqual,
    graphInstance,
    flowStyle,
    isRunning,
  ]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;

    // 自适应缩放只调整视图。容器尺寸未稳定时跳过，避免用 0 尺寸算出错误比例
    if (zoomType === "auto" && width > 1 && height > 1) {
      graph.zoomToFit({ padding: 20, maxScale: 1 });
    }
  }, [zoomType, autoFitRefresh, width, height, graphInstance]);
  useEffect(() => {
    const graph = graphRef.current;
    if (graph) {
      if (graph.options) {
        graph.options.interacting = !isRunning;
      }

      if (isRunning) {
        // 清除当前 hover 的边
        if (hoveredEdgeIdRef.current) {
          const edge = graph.getCellById(hoveredEdgeIdRef.current);
          if (edge && edge.isEdge()) {
            // removeEdgeToolsById logic inlined
            edge.removeTools();
            const view = graph.findViewByCell(edge);
            (view as any)?.removeTools?.();

            // 恢复样式
            const { color, lineStyle } = flowLineStyleRef.current || {};
            const attrs = edge.getAttrs();
            const newAttrs = { ...attrs };
            newAttrs.line = { ...newAttrs.line, stroke: color || "#A2B1C3" };
            const dash = lineStyle === "dash" ? "5 5" : "0";
            newAttrs.line = { ...newAttrs.line, strokeDasharray: dash };
            edge.setAttrs(newAttrs);
            edge.setZIndex(1);
          }
          hoveredEdgeIdRef.current = null;
        }
        // 清除定时器
        hoverTimerRef.current.forEach((timer) => clearTimeout(timer));
        hoverTimerRef.current.clear();

        // 禁用交互
        graph.disableSelection();
        graph.disableSnapline();
        graph.disableKeyboard();
      } else {
        // 恢复交互
        graph.enableSelection();
        graph.enableSnapline();
        graph.enableKeyboard();
      }
    }
  }, [isRunning]);

  return (
    <div
      className={classNames(styles.wrapper, {
        [styles.showToolbarAlways]: flowToolbar?.showMode === "normal",
      })}
    >
      <div className={classNames(styles.container)} ref={containerRef}></div>
      {showToolbar && (
        <FlowToolbar
          className={styles.toolbar}
          zoom={viewZoom}
          zoomType={zoomType}
          onUpdateZoom={onUpdateZoom}
          onUpdateZoomType={(next) => {
            if (next === "custom") {
              onUpdateZoomType?.(next, viewZoomRef.current);
              return;
            }
            onUpdateZoomType?.(next);
          }}
          flowToolbar={flowToolbar}
          onAddNode={(pos) => onAddNode(pos, getGraphPos(pos.x, pos.y - 200))}
          onAutoFit={() => setAutoFitRefresh(Math.random())}
          onRun={() => handleRun()}
          isRunning={isRunning}
        />
      )}
    </div>
  );
};

const FatFlow = React.forwardRef(FatFlowInner) as <T extends LogicFlow.Node>(
  props: FatFlowProps<T> & { ref?: React.Ref<FatFlowHandle> },
) => ReturnType<typeof FatFlowInner>;

export default FatFlow;
