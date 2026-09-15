import React, { useContext } from "react";
import { Button } from "antd";
import { HolderOutlined } from "@ant-design/icons";
import { FatTableContext, RowContext } from "../../fatTableContext";
import { isFunction } from "lodash";

const DragHandle: React.FC = () => {
  const { setActivatorNodeRef, listeners } = useContext(RowContext);
  const { sortDragButton } = useContext(FatTableContext);
  if (isFunction(sortDragButton)) {
    return sortDragButton(setActivatorNodeRef, listeners);
  }
  return (
    <Button
      type="text"
      size="small"
      icon={sortDragButton || <HolderOutlined />}
      style={{ cursor: "move" }}
      ref={setActivatorNodeRef}
      {...listeners}
    />
  );
};

export default DragHandle;
