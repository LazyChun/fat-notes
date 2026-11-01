import { useClickAway } from "ahooks";
import React, { ReactNode, useEffect, useRef } from "react";

interface ContentProps {
  children: ReactNode;
  className: string;
  // 关闭时间选项器
  onClose: () => void;
}

const Content = (props: ContentProps) => {
  const { children, className, onClose } = props;
  const ref = useRef<HTMLDivElement>(null);
  // 按下时目标还在面板内。切到年份/月份面板会卸载原按钮，click 到达 document 时 target 已脱离 DOM，contains 会失败 - AgentCode
  const pointerDownInsideRef = useRef(false);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const node = event.target;
      pointerDownInsideRef.current =
        node instanceof Node && !!ref.current?.contains(node);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, []);

  useClickAway((event) => {
    const node = event.target;
    if (
      pointerDownInsideRef.current ||
      (node instanceof Node && !node.isConnected)
    ) {
      pointerDownInsideRef.current = false;
      return;
    }
    onClose();
  }, ref);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
};

export default Content;
