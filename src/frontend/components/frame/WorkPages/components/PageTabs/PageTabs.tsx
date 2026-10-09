import React, { useEffect, useMemo, useRef, useState } from "react";
import styles from "./PageTabs.less";
import classnames from "classnames";
import { TabItem, TabsActions } from "./components";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { useEventListener } from "ahooks";
import { onReorderTab } from "reducers/frame/workSlice";

interface PageTabsProps {
  // 分割面板
  panel: WorkFrameState.SplitPanel;
}

// 页面tab
const PageTabs = (props: PageTabsProps) => {
  // 当前分割面板
  const { panel } = props;
  // 页面页签
  const pageTabs = panel.tabs;
  const dispatch = useAppDispatch();
  const pageInfos = useAppSelector((state) => state.book.pageInfos);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [draggingTabId, setDraggingTabId] = useState<string | null>(null);
  const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);
  const draggingTabIdRef = useRef<string | null>(null);

  const pageInfoMap = useMemo(() => {
    return new Map(pageInfos.map((info) => [info.id, info] as const));
  }, [pageInfos]);
  // 鼠标滚动监听  横向滚动tabs滚动条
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
      `[data-tab-id="${panel.activeTabId}"]`,
    );
    activeTabEl?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [panel.activeTabId, pageTabs.length]);

  return (
    <div className={classnames(styles.container)}>
      <div ref={tabsRef} className={styles.tabsScroller}>
        {pageTabs.map((tab) => {
          const pageInfo = pageInfoMap.get(tab.boardId);
          const isDragging = draggingTabId === tab.id;
          const isDragOver =
            dragOverTabId === tab.id && draggingTabId !== tab.id;
          return (
            <TabItem
              key={"panel_" + panel.id + "_tab_" + tab.id}
              panel={panel}
              page={tab}
              tab={pageInfo}
              draggable
              isDragging={isDragging}
              isDragOver={isDragOver}
              onDragStart={(e) => {
                setDraggingTabId(tab.id);
                setDragOverTabId(null);
                draggingTabIdRef.current = tab.id;
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", tab.id);
              }}
              onDragEnter={(e) => {
                const fromTabId =
                  draggingTabIdRef.current ??
                  e.dataTransfer.getData("text/plain");
                if (fromTabId === tab.id) return;
                e.preventDefault();
                setDragOverTabId(tab.id);
              }}
              onDragOver={(e) => {
                const fromTabId =
                  draggingTabIdRef.current ??
                  e.dataTransfer.getData("text/plain");
                if (fromTabId === tab.id) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setDragOverTabId(tab.id);
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const fromTabId =
                  draggingTabIdRef.current ??
                  draggingTabId ??
                  e.dataTransfer.getData("text/plain");
                if (!fromTabId || fromTabId === tab.id) {
                  setDraggingTabId(null);
                  setDragOverTabId(null);
                  draggingTabIdRef.current = null;
                  return;
                }
                dispatch(
                  onReorderTab({
                    panelId: panel.id,
                    fromTabId,
                    toTabId: tab.id,
                  }),
                );
                setDraggingTabId(null);
                setDragOverTabId(null);
                draggingTabIdRef.current = null;
              }}
              onDragEnd={() => {
                setDraggingTabId(null);
                setDragOverTabId(null);
                draggingTabIdRef.current = null;
              }}
            />
          );
        })}
      </div>
      <div className={styles.actions}>
        <TabsActions panel={panel} />
      </div>
    </div>
  );
};

export default PageTabs;
