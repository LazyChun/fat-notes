import React, { useLayoutEffect, useRef } from "react";
import styles from "./IfNode.less";
import { DotRegion } from "../base";
import { IfNodeCondition, IfNodeElse } from "./components";

interface IfNodeProps {
  node?: LogicFlow.IfNode;
  onUpdateNodePos?: (
    nodeId: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => void;
}

const IfNode = (props: IfNodeProps) => {
  const { node, onUpdateNodePos } = props;
  const conditions = node?.conditions || [];
  const containerRef = useRef<HTMLDivElement>(null);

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
      {conditions.map((c, idx) => (
        <DotRegion
          key={c.id}
          dotRefId={c.id}
          dotRefType="ifCondition"
          dotPosition="right"
        >
          <IfNodeCondition
            condition={c}
            label={idx === 0 ? "如果" : "否则如果"}
          />
        </DotRegion>
      ))}
      <DotRegion dotRefId="else" dotRefType="ifCondition" dotPosition="right">
        <IfNodeElse />
      </DotRegion>
    </div>
  );
};

export default IfNode;
