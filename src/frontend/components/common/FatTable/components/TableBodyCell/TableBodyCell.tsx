import React, { useContext } from "react";
import classNames from "classnames";
import styles from "./TableBodyCell.less";
import { FatTableContext } from "../../fatTableContext";
import type { UniqueIdentifier } from "@dnd-kit/core";

interface DragIndexState {
  active: UniqueIdentifier;
  over: UniqueIdentifier | undefined;
  direction?: "left" | "right";
}

interface BodyCellProps extends React.HTMLAttributes<HTMLTableCellElement> {
  id: string;
}

const dragActiveStyle = (dragState: DragIndexState, id: string) => {
  const { active, over, direction } = dragState;
  // drag active style
  let style: React.CSSProperties = {};
  if (active && active === id) {
    style = { backgroundColor: "gray", opacity: 0.5 };
  }
  // dragover dashed style
  else if (over && id === over && active !== over) {
    style =
      direction === "right"
        ? { borderRight: "2px dashed #006aff" }
        : { borderLeft: "2px dashed #006aff" };
  }
  return style;
};

const TableBodyCell = (props: BodyCellProps) => {
  const dragState = useContext<DragIndexState>(FatTableContext);
  const { rowSortable, setCursorPlace } = useContext(FatTableContext);
  return (
    <td
      {...props}
      onMouseEnter={() => rowSortable && setCursorPlace("body")}
      style={{ ...props.style, ...dragActiveStyle(dragState, props.id) }}
    />
  );
};

export default TableBodyCell;
