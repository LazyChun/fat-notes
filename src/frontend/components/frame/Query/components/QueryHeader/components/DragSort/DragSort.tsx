import React, { forwardRef, useContext } from "react";
import styles from "./DragSort.less";
import { HolderOutlined } from "@ant-design/icons";
import { QueryContext } from "../../../query";
import { useSortable } from "@dnd-kit/sortable";

const DragSort = forwardRef<HTMLDivElement>((_props, ref) => {
  const { query } = useContext(QueryContext);
  const { attributes, listeners } = useSortable({ id: query.id });
  return (
    <div
      ref={ref}
      className={styles.container}
      {...attributes}
      {...listeners}
      data-drag-handle
    >
      <HolderOutlined />
    </div>
  );
});

export default DragSort;
