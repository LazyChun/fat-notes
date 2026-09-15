import React, { useContext, useMemo } from "react";
import classNames from "classnames";
import styles from "./TableHeaderCell.less";
import { Resizable, ResizeCallbackData } from "react-resizable";
import { FatTableContext } from "../../fatTableContext";
import type { UniqueIdentifier } from "@dnd-kit/core";
import { useSortable } from "@dnd-kit/sortable";
import { useSafeState } from "ahooks";
import { useEventListener } from "ahooks";

// @ts-ignore
interface HeaderCellProps extends React.HTMLAttributes<HTMLTableCellElement> {
  id: string;
  onResize?:
    | ((e: React.SyntheticEvent, data: ResizeCallbackData) => any)
    | undefined;
  width: number;
  [x: string]: any;
}

interface DragIndexState {
  active: UniqueIdentifier;
  over: UniqueIdentifier | undefined;
  direction?: "left" | "right";
}

// 列排序颜色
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

const TableHeaderCell = (props: HeaderCellProps) => {
  const { onResize, width, ...restProps } = props;
  const dragState = useContext(FatTableContext);
  const {
    thClass,
    resizable: resize,
    sortable,
    resizing,
    setResizing,
    setCursorPlace,
    rowSortable,
  } = dragState;
  // 列宽配置
  const handleResize = (e: React.SyntheticEvent, data: ResizeCallbackData) => {
    onResize?.(e, data);
  };

  const [resizingConfirmed, setResizingConfirmed] = useSafeState(false);

  const { attributes, listeners, setNodeRef, isDragging } = useSortable({
    id: props.id,
  });
  const style: React.CSSProperties = {
    ...props.style,
    cursor: "move",
    ...(isDragging
      ? { position: "relative", zIndex: 9999, userSelect: "none" }
      : {}),
    ...dragActiveStyle(dragState, props.id),
  };

  useEventListener(
    "mouseup",
    () => {
      setResizing(false), setResizingConfirmed(false);
    },
    { enable: resizingConfirmed }
  );

  const resizable = useMemo(() => {
    if (restProps.className?.indexOf("[drag]") >= 0) {
      return false;
    }
    return resize;
  }, [resize]);

  if (resizable === false && sortable === false) {
    return <th {...restProps} />;
  }

  if (!width && resizable !== false) {
    return (
      <th {...restProps} className={classNames(thClass, restProps.className)} />
    );
  }

  if (resizable !== false && sortable === false) {
    return (
      <Resizable
        onResize={handleResize}
        width={width}
        height={0}
        handle={
          <div
            className={classNames(styles.resizeHandle, {
              [styles.inResizing]: resizing && resizingConfirmed,
            })}
          ></div>
        }
        resizeHandles={["e"]}
      >
        <th {...restProps} />
      </Resizable>
    );
  }

  if (sortable && resizable === false) {
    return (
      <th
        {...restProps}
        ref={setNodeRef}
        style={style}
        {...attributes}
        {...listeners}
      />
    );
  }
  console.log("ddggg====>>AGGG", props);
  return (
    <Resizable
      className={classNames(styles.resize)}
      onResize={handleResize}
      width={width}
      height={0}
      handle={
        <div
          onMouseEnter={() => {
            setResizing(true);
          }}
          onMouseDownCapture={() => {
            setResizingConfirmed(true);
          }}
          onMouseLeave={() => {
            if (!resizingConfirmed) {
              setResizing(false);
            }
          }}
          className={classNames(styles.resizeHandle, {
            [styles.inResizing]: resizing && resizingConfirmed,
          })}
        ></div>
      }
      resizeHandles={["e"]}
    >
      {resizing ? (
        <th
          {...restProps}
          onMouseEnter={() => rowSortable && setCursorPlace("head")}
          className={classNames(
            styles.resizeTh,
            styles.resizing,
            restProps.className
          )}
        />
      ) : (
        <th
          {...restProps}
          className={classNames(styles.resizeTh, restProps.className)}
          ref={setNodeRef}
          onMouseEnter={() => rowSortable && setCursorPlace("head")}
          style={style}
          {...attributes}
          {...listeners}
        />
      )}
    </Resizable>
  );
};

export default TableHeaderCell;
