import React, { useCallback, useMemo, useRef } from "react";
import styles from "./IterationNode.less";
import BlockFlow from "../../../../BlockFlow";
import { uniqBy } from "lodash";

interface IterationNodeProps {
  node: LogicFlow.IterationNode;
  i18n: I18nFn;
  outerPreNodes?: LogicFlow.Node[];
  onUpdateNodePos?: (
    nodeId: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => void;
  onUpdateNode?: (node: LogicFlow.Node) => void;
  flowStyle?: Block.FlowStyle;
}

const IterationNode: React.FC<IterationNodeProps> = (props) => {
  const { node, onUpdateNode, i18n, flowStyle, outerPreNodes } = props;
  const containerRef = useRef<HTMLDivElement>(null);

  const loopInputPreNode = useMemo((): LogicFlow.Node => {
    const outParams: LogicFlow.OutParams = (node.inParams || [])
      .filter((p) => !!p.name)
      .map((p) => {
        return {
          id: p.id,
          name: p.name,
          dataType: p.dataType,
          path: [p.id],
        };
      });
    outParams.push(
      {
        id: "item",
        name: "[x]",
        dataType: "object",
        path: ["item"],
      },
      {
        id: "index",
        name: "[x].index",
        dataType: "number",
        path: ["index"],
      },
    );
    return {
      id: node.id,
      pos: { x: 0, y: 0, w: 0, h: 0 },
      name: node.name,
      type: node.type,
      dotsDirection: "leftToRight",
      dots: [],
      inParams: [],
      outParams,
      description: "",
      __varTypeOverride: "varGroup",
    } as LogicFlow.Node & { __varTypeOverride?: string };
  }, [node.id, node.inParams, node.name, node.type]);

  const externalPreNodes = useMemo(() => {
    return uniqBy([loopInputPreNode, ...(outerPreNodes || [])], (n) => n.id);
  }, [outerPreNodes, loopInputPreNode]);

  const subFlow = useMemo(() => {
    return (
      node.flow || {
        id: `sub_${node.id}`,
        mode: "simple",
        orient: "horizontal",
        nodes: [],
        lines: [],
        zoomType: "auto",
        zoom: 100,
        version: "1.0.0",
      }
    );
  }, [node.flow, node.id]);

  const handleUpdateSubFlow = useCallback(
    (newFlow: LogicFlow.Flow) => {
      // 自动扩容逻辑
      let maxW = node.pos.w;
      let maxH = node.pos.h;
      const PADDING = 60;

      newFlow.nodes.forEach((n) => {
        const right = n.pos.x + n.pos.w + PADDING;
        const bottom = n.pos.y + n.pos.h + PADDING;
        if (right > maxW) maxW = right;
        if (bottom > maxH) maxH = bottom;
      });

      const newNode = {
        ...node,
        flow: newFlow,
        layout: { ...node.pos, w: maxW, h: maxH },
      };

      onUpdateNode?.(newNode);
    },
    [node, onUpdateNode],
  );

  const handleSaveFlow = useCallback(async () => {}, []);

  return (
    <div
      className={styles.container}
      ref={containerRef}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <BlockFlow
        flow={subFlow}
        i18n={i18n}
        flowStyle={flowStyle}
        showToolbar={false}
        inFlowNode={true}
        externalPreNodes={externalPreNodes}
        onUpdateFlow={handleUpdateSubFlow}
        onSaveFlow={handleSaveFlow}
      />
    </div>
  );
};

export default IterationNode;
