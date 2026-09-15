import React, { useLayoutEffect, useRef } from "react";
import styles from "./QuestionClassificationNode.less";
import { DotRegion } from "../base";

interface QuestionClassificationNodeProps {
  node?: LogicFlow.QuestionClassificationNode;
  onUpdateNode?: (node: LogicFlow.Node) => void;
  onUpdateNodePos?: (
    nodeId: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => void;
}

const QuestionClassificationNode = (props: QuestionClassificationNodeProps) => {
  const { node, onUpdateNode, onUpdateNodePos } = props;
  const conditions = node?.conditions || [];
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!node || !onUpdateNode) return;
    const refType = "questionClassificationCondition";
    const existingDots = node.dots || [];
    const existedRefIds = new Set<string>();
    existingDots.forEach((d) => {
      if (d.position === "right" && d.refType === refType && d.refId) {
        existedRefIds.add(String(d.refId));
      }
    });

    const missingConditions = (node.conditions || []).filter(
      (c) => !existedRefIds.has(c.id),
    );
    if (missingConditions.length === 0) return;

    const nextDots = existingDots.map((d) => ({ ...d }));
    missingConditions.forEach((c) => {
      const freeIdx = nextDots.findIndex(
        (d) => d.position === "right" && !d.refId && !d.refType,
      );
      if (freeIdx >= 0) {
        nextDots[freeIdx] = { ...nextDots[freeIdx], refId: c.id, refType };
      } else {
        nextDots.push({
          id: `${node.id}_${c.id}_dot`,
          position: "right",
          refId: c.id,
          refType,
        });
      }
    });
    onUpdateNode({ ...node, dots: nextDots });
  }, [node?.id, node?.dots, node?.conditions, onUpdateNode]);

  useLayoutEffect(() => {
    if (!node || !onUpdateNodePos) return;
    const el = containerRef.current;
    if (!el) return;

    let rafId = 0;

    const syncHeight = () => {
      const contentH = el.scrollHeight || el.offsetHeight;
      const nextH = Math.max(86, Math.ceil(contentH + 40));
      const curH = Number(node.pos?.h || 0);
      if (Math.abs(curH - nextH) > 2) {
        onUpdateNodePos(
          node.id,
          Number(node.pos.x),
          Number(node.pos.y),
          Number(node.pos.w),
          nextH,
        );
      }
    };

    const schedule = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(syncHeight);
    };

    schedule();
    const ro = new ResizeObserver(schedule);
    ro.observe(el);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [
    node?.id,
    node?.pos?.x,
    node?.pos?.y,
    node?.pos?.w,
    node?.pos?.h,
    onUpdateNodePos,
  ]);

  return (
    <div ref={containerRef} className={styles.container}>
      {conditions.map((c) => (
        <DotRegion
          key={c.id}
          dotRefId={c.id}
          dotRefType="questionClassificationCondition"
          dotPosition="right"
        >
          <div className={styles.conditionItem}>
            <div className={styles.conditionName}>
              {String(c.name || "").trim() || "未设置"}
            </div>
          </div>
        </DotRegion>
      ))}
      {conditions.length === 0 ? (
        <div className={styles.empty}>未添加分类条件</div>
      ) : null}
    </div>
  );
};

export default QuestionClassificationNode;
