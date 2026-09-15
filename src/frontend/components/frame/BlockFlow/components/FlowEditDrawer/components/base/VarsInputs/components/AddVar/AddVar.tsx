import React from "react";
import { Icon } from "components";
import { IconType } from "enums";

interface AddVarProps {
  onAdd: () => void;
}

// 添加变量
const AddVar = (props: AddVarProps) => {
  const { onAdd } = props;
  return <Icon size={20} onClick={() => onAdd()} type={IconType.ADD} button />;
};

export default AddVar;
