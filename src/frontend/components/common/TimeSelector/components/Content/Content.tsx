import { useClickAway } from "ahooks";
import React, { ReactNode, useRef } from "react";

interface ContentProps {
  children: ReactNode;
  className: string;
  // 关闭时间选项器
  onClose: () => void;
}

const Content = (props: ContentProps) => {
  const { children, className, onClose } = props;
  const ref = useRef();
  useClickAway(() => {
    onClose();
  }, ref.current);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
};

export default Content;
