import React, {
  Key,
  ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import classNames from "classnames";
import styles from "./FatTable.less";
import { Table, TableColumnsType, TableProps, TableColumnType } from "antd";
import "react-resizable/css/styles.css";
import {
  TableBodyCell,
  TableHeaderCell,
  TableRow,
  DragHandle,
  Total,
} from "./components";
import { useSafeState } from "ahooks";
import { FatTableContext } from "./fatTableContext";
import {
  restrictToParentElement,
  restrictToVerticalAxis,
  snapCenterToCursor,
} from "@dnd-kit/modifiers";
import type {
  DragEndEvent,
  DragOverEvent,
  UniqueIdentifier,
} from "@dnd-kit/core";
import {
  closestCenter,
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  horizontalListSortingStrategy,
  verticalListSortingStrategy,
  SortableContext,
} from "@dnd-kit/sortable";
import type { SyntheticListenerMap } from "@dnd-kit/core/dist/hooks/utilities";
import { get, isEmpty } from "lodash";
import { useExecute } from "hooks";

// dnd-kit 判断排序项时写的是 `'id' in item`。
// null 的 typeof 也是 "object"，主键为空的行会直接抛 TypeError。
const toSortableItemId = (value: unknown, fallback: string): string | number => {
  if (value == null) {
    return fallback;
  }
  if (typeof value === "object") {
    const id = (value as { id?: unknown }).id;
    return id == null ? fallback : (id as string | number);
  }
  return value as string | number;
};

interface DragIndexState {
  active: UniqueIdentifier;
  over: UniqueIdentifier | undefined;
  direction?: "left" | "right";
}

interface MoveInfo {
  moveRowKey: Key;
  targetRowKey: Key;
  targetPositon: string;
}

export interface FatTableProps<T> extends TableProps<T> {
  resizable?: boolean;
  sortable?: boolean;

  rowSortable?: boolean;
  dragButton?:
    | ((
        setActivatorNodeRef: (element: HTMLElement | null) => void,
        listeners: SyntheticListenerMap,
      ) => ReactNode)
    | ReactNode;
  dragPosition?: "left" | "right";

  onRowSortEnd?: (sortedItems: T[], info: MoveInfo) => void;

  rowSortTitle?: ReactNode;

  // 保存在session中的key
  sessionStoreKey?: string;
}

// 扩展Table,支持列宽度拖动，列顺序拖动，行顺序拖动
const FatTable = <T,>(props: FatTableProps<T>) => {
  const {
    resizable,
    sortable = false,
    rowKey = "key",
    rowSortable = false,
    dragButton,
    dataSource = [],
    dragPosition = "left",
    onRowSortEnd,
    sessionStoreKey,
    rowSortTitle,
  } = props;

  // 宽度设置
  const [inResizing, setInResizing] = useSafeState(false);
  // 鼠标位置
  const [cursorPlace, setCursorPlace] = useSafeState<"head" | "body" | string>(
    "",
  );
  // 列排序中
  const [sorting, setSorting] = useSafeState(false);
  const inBody = cursorPlace === "body" && !inResizing;

  const tableKey = useMemo(() => {
    return "table_" + Math.random();
  }, []);

  const thClass = useMemo(() => {
    return tableKey + "_th";
  }, [tableKey]);

  // 获取初始化columns
  const getInitColumns = () => {
    const pColumns = props.columns;
    const sortCol: TableColumnType<T> = {
      key: "",
      title: rowSortTitle,
      align: "center",
      width: 80,
      minWidth: 80,
      className: classNames(thClass, "[drag]"),
      render: () => <DragHandle />,
    };
    if (rowSortable) {
      const newColumns =
        dragPosition === "left"
          ? [sortCol, ...pColumns]
          : [...pColumns, sortCol];
      return (
        newColumns?.map((item, i) => ({
          ...item,
          key: item?.key || `${i}`,
          onHeaderCell: () => ({ id: `${i}` }),
          onCell: () => ({ id: `${i}` }),
        })) || []
      );
    }
    return (
      pColumns?.map((item, i) => ({
        ...item,
        key: item?.key || `${i}`,
        onHeaderCell: () => ({ id: `${i}` }),
        onCell: () => ({ id: `${i}` }),
      })) || []
    );
  };
  const [columns, setColumns] = useSafeState<TableColumnsType<T>>(() => {
    return getInitColumns();
  });
  useExecute(
    () => {
      const cols = getInitColumns();
      const timer = setTimeout(() => {
        setColumns(cols);
        clearTimeout(timer);
      }, 0);
    },
    [props.columns],
    false,
  );

  const handleResize =
    (index: number) =>
    (event: any, { size }: any) => {
      setColumns((prevColumns) => {
        const nextColumns = [...prevColumns];
        nextColumns[index] = {
          ...nextColumns[index],
          width: size.width,
        };
        return nextColumns;
      });
    };

  // 更新后的Table
  const resizableColumns = columns?.map((col: any, index: number) => ({
    ...col,
    // @ts-ignore
    onHeaderCell: (props) => {
      if (!resizable) {
        return {
          ...col.onHeaderCell(props),
          onResize: handleResize(index),
        };
      }
      return {
        ...col.onHeaderCell(props),
        width: props.width,
        onResize: handleResize(index),
      };
    },
  }));

  const tableId = useMemo(() => {
    return props.id || tableKey;
  }, [props.id]);

  useEffect(() => {
    if (!resizable) {
      return;
    }
    const thEles = document
      .getElementById(tableId)
      .getElementsByClassName(thClass);

    for (let i = 0; i < thEles.length; i++) {
      const thEle = thEles.item(i);
      if (columns[i]) {
        columns[i].width = thEle.clientWidth;
      }
    }

    setColumns([...columns]);
  }, [
    $.toKey(columns.map((item) => item.width)),
    tableId,
    thClass,
    dragPosition,
    sortable,
  ]);

  const [dragIndex, setDragIndex] = useSafeState<DragIndexState>({
    active: -1,
    over: -1,
  });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        // https://docs.dndkit.com/api-documentation/sensors/pointer#activation-constraints
        distance: 1,
      },
    }),
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (active.id !== over?.id) {
      setColumns((prevState) => {
        const activeIndex = prevState.findIndex((i) => i.key === active?.id);
        const overIndex = prevState.findIndex((i) => i.key === over?.id);
        return arrayMove(prevState, activeIndex, overIndex);
      });
    }
    setDragIndex({ active: -1, over: -1 });
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    const activeIndex = columns.findIndex((i) => i.key === active.id);
    const overIndex = columns.findIndex((i) => i.key === over?.id);
    setDragIndex({
      active: active.id,
      over: over?.id,
      direction: overIndex > activeIndex ? "right" : "left",
    });
  };

  const onRowSortDragEnd = ({ active, over }: DragEndEvent) => {
    if (active.id !== over?.id) {
      let oldData = [...dataSource];
      if (oldData) {
        const activeIndex = oldData.findIndex(
          (record) => get(record, "key") === active?.id,
        );
        const overIndex = oldData.findIndex(
          (record) => get(record, "key") === over?.id,
        );
        const newData = arrayMove(oldData, activeIndex, overIndex);
        onRowSortEnd?.(newData, {
          moveRowKey: active?.id,
          targetRowKey: over?.id,
          targetPositon: overIndex > activeIndex ? "after" : "before",
        });
      }
    }
  };

  const hanldeDragEnd = (event: DragEndEvent) => {
    if (rowSortable && inBody && !inResizing) {
      onRowSortDragEnd(event);
    } else if (sortable) {
      onDragEnd(event);
    }
    if (sorting) {
      setSorting(false);
    }
  };

  const handleDragStart = (_event: DragEndEvent) => {
    if (!inBody && !inResizing && sortable) {
      setSorting(true);
    }
  };

  // table刷新key
  const tableRefreshKey = useMemo(() => {
    if (isEmpty(dataSource) || isEmpty(columns) || !sortable) {
      return tableId;
    }
    return Math.random().toString();
  }, [rowSortable, inBody, dataSource.length, columns.length, sortable]);

  return sortable || rowSortable ? (
    <FatTableContext.Provider
      value={{
        thClass,
        sortable,
        resizable,
        setCursorPlace: setCursorPlace,
        sortDragButton: dragButton,
        ...dragIndex,
        resizing: inResizing,
        setResizing: setInResizing,
        rowSortable,
      }}
    >
      <DndContext
        sensors={sensors}
        modifiers={
          rowSortable && inBody
            ? [restrictToVerticalAxis]
            : [snapCenterToCursor, restrictToParentElement]
        }
        onDragStart={handleDragStart}
        onDragEnd={hanldeDragEnd}
        onDragOver={rowSortable && inBody ? undefined : onDragOver}
        collisionDetection={closestCenter}
      >
        <SortableContext
          items={
            rowSortable && inBody
              ? dataSource.map((record, index) =>
                  toSortableItemId(get(record, "key"), `row_${index}`),
                )
              : resizableColumns.map((item, index) =>
                  toSortableItemId(item?.key, `col_${index}`),
                )
          }
          strategy={
            rowSortable && inBody
              ? verticalListSortingStrategy
              : horizontalListSortingStrategy
          }
        >
          <Table<T>
            id={tableId}
            key={tableRefreshKey}
            rowKey={rowKey}
            size={"small"}
            {...props}
            pagination={{
              ...props?.pagination,
              style: { position: "relative" },
              showTotal: (total) => {
                return <Total total={total} />;
              },
            }}
            columns={resizableColumns}
            scroll={props.scroll || { x: "max-content" }} // 添加滚动条以适应自适应宽度
            components={{
              header: {
                cell: TableHeaderCell,
              },

              body:
                rowSortable && inBody && !sorting
                  ? { row: TableRow }
                  : { cell: TableBodyCell },
            }}
          />
        </SortableContext>
        {rowSortable && inBody ? null : (
          <DragOverlay>
            <th style={{ backgroundColor: "gray", padding: 16 }}>
              {
                columns[columns.findIndex((i) => i.key === dragIndex.active)]
                  ?.title as React.ReactNode
              }
            </th>
          </DragOverlay>
        )}
      </DndContext>
    </FatTableContext.Provider>
  ) : (
    <FatTableContext.Provider
      value={{
        thClass,
        sortable,
        resizable,
        ...dragIndex,
        setCursorPlace: setCursorPlace,
        resizing: inResizing,
        setResizing: setInResizing,
        rowSortable,
      }}
    >
      <Table<T>
        id={tableId}
        size={"small"}
        {...props}
        pagination={{
          ...props?.pagination,
          style: { position: "relative" },
          showTotal: (total) => {
            return <Total total={total} />;
          },
        }}
        columns={resizable === false ? props.columns : resizableColumns}
        scroll={props.scroll || { x: "max-content" }} // 添加滚动条以适应自适应宽度
        components={{
          header: {
            cell: TableHeaderCell,
          },
        }}
      />
    </FatTableContext.Provider>
  );
};

export default FatTable;
