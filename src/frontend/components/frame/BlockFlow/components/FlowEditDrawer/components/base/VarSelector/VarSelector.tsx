import React, { ReactNode } from "react";
import { Popover } from "antd";
import { VarCustomPanel } from "./components";
import { useSafeState } from "ahooks";

interface VarSelectorProps {
  children: ReactNode;
  // 数据类型限制
  dataTypesRequired?: string[];
  preNodes: LogicFlow.Node[];
  onSelectVar: (varRef: LogicFlow.VarRef) => void;
  varRef?: LogicFlow.VarRef;
}

// 变量引用选择器
const VarSelector = (props: VarSelectorProps) => {
  const { onSelectVar, children, preNodes, varRef } = props;
  const [open, setOpen] = useSafeState(false);

  const handleSelectVar = (varRef: LogicFlow.VarRef) => {
    onSelectVar(varRef);
    setOpen(false);
  };

  return (
    <Popover
      content={
        <VarCustomPanel
          varRef={varRef}
          onSelectVar={handleSelectVar}
          preNodes={preNodes}
        />
      }
      getPopupContainer={() => document.body}
      arrow={false}
      placement={"topLeft"}
      open={open}
      onOpenChange={setOpen}
      trigger={"click"}
      destroyOnHidden={true}
    >
      <span>{children}</span>
    </Popover>
  );
};

export default VarSelector;
