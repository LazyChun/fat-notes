import React from "react";
import styles from "./FuncTabs.less";
import classnames from "classnames";
import { Icon } from "components";
import { IconType } from "enums";
import { useEventListener } from "ahooks";
import { useEffect, useRef, useState } from "react";

interface FuncTabsProps {
  tabs: FuncState.FuncTab[];
  activeFuncId: string;
  onActive: (funcId: string) => void;
  onClose: (funcId: string) => void;
  onReorder: (fromFuncId: string, toFuncId: string) => void;
}

const FuncTabs: React.FC<FuncTabsProps> = (props) => {
  const { tabs, activeFuncId, onActive, onClose, onReorder } = props;
  const tabsRef = useRef<HTMLDivElement>(null);
  const [draggingTabId, setDraggingTabId] = useState<string | null>(null);
  const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);
  const draggingTabIdRef = useRef<string | null>(null);
  const ignoreClickRef = useRef(false);

  useEventListener(
    "wheel",
    (e) => {
      const el = tabsRef.current;
      if (!el) return;
      const event = e as WheelEvent & { wheelDelta?: number };
      const wheelDelta =
        typeof event.wheelDelta === "number" ? event.wheelDelta : -event.deltaY;
      el.scrollLeft = el.scrollLeft - wheelDelta;
    },
    { target: tabsRef },
  );

  useEffect(() => {
    const el = tabsRef.current;
    if (!el) return;
    const activeTabEl = el.querySelector<HTMLElement>(
      `[data-tab-id="${activeFuncId}"]`,
    );
    activeTabEl?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeFuncId, tabs.length]);

  if (!tabs.length) {
    return null;
  }

  return (
    <div className={styles.tabsBar}>
      <div ref={tabsRef} className={styles.tabsScroller}>
        {tabs.map((tab) => {
          const isDragging = draggingTabId === tab.funcId;
          const isDragOver =
            dragOverTabId === tab.funcId && draggingTabId !== tab.funcId;
          return (
            <div
              key={tab.funcId}
              data-tab-id={tab.funcId}
              draggable
              onDragStart={(e) => {
                ignoreClickRef.current = true;
                setDraggingTabId(tab.funcId);
                setDragOverTabId(null);
                draggingTabIdRef.current = tab.funcId;
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", tab.funcId);
              }}
              onDragEnter={(e) => {
                const fromTabId =
                  draggingTabIdRef.current ??
                  e.dataTransfer.getData("text/plain");
                if (fromTabId === tab.funcId) return;
                e.preventDefault();
                setDragOverTabId(tab.funcId);
              }}
              onDragOver={(e) => {
                const fromTabId =
                  draggingTabIdRef.current ??
                  e.dataTransfer.getData("text/plain");
                if (fromTabId === tab.funcId) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setDragOverTabId(tab.funcId);
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const fromTabId =
                  draggingTabIdRef.current ??
                  draggingTabId ??
                  e.dataTransfer.getData("text/plain");
                if (!fromTabId || fromTabId === tab.funcId) {
                  setDraggingTabId(null);
                  setDragOverTabId(null);
                  draggingTabIdRef.current = null;
                  return;
                }
                onReorder(fromTabId, tab.funcId);
                setDraggingTabId(null);
                setDragOverTabId(null);
                draggingTabIdRef.current = null;
              }}
              onDragEnd={() => {
                requestAnimationFrame(() => {
                  ignoreClickRef.current = false;
                });
                setDraggingTabId(null);
                setDragOverTabId(null);
                draggingTabIdRef.current = null;
              }}
              onClick={() => {
                if (ignoreClickRef.current) return;
                onActive(tab.funcId);
              }}
              className={classnames(styles.tabItem, {
                [styles.tabActive]: tab.funcId === activeFuncId,
                [styles.dragging]: isDragging,
                [styles.dragOver]: isDragOver,
              })}
            >
              <div className={styles.tabName}>{tab.funcName || tab.funcId}</div>
              <Icon
                type={IconType.CLOSE}
                size={12}
                button
                className="tabCloseBtn"
                onClick={(event) => {
                  event.stopPropagation();
                  event.preventDefault();
                  onClose(tab.funcId);
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default FuncTabs;
