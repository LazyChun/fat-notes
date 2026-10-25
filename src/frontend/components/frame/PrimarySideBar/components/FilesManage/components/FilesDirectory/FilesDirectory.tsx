import React, { Key, useEffect, useMemo, useRef, useState } from "react";
import styles from "./FilesDirectory.less";
import { LevelTree } from "components";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { book } from "utils";
import { FileItem } from "./components";
import { FileRightMenu } from "./components/FileItem/components";
import { head, isEmpty } from "lodash";
import {
  onMoveCatalog,
  onSelectCatalog,
  onUpdatedExpandedCalalogs,
  onSaveCatalogsConf,
} from "reducers/book/bookSlice";
import { onOpenBoard, onSwitchBoard } from "reducers/frame/workSlice";

import classNames from "classnames";

interface FilesDirectoryProps {}

// 文件目录
const FilesDirectory = (props: FilesDirectoryProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const menuSeqRef = useRef(0);
  const [contextMenu, setContextMenu] = useState<{
    seq: number;
    x: number;
    y: number;
    boardId: string;
    boardName: string;
    variant: "file" | "paste";
  } | null>(null);
  const isManualActionRef = useRef(false);
  const prevActiveCatalogRef = useRef<string>("");
  const prevExpandedCatalogsRef = useRef<Key[]>([]);
  const lastSkipAutoScrollVersionRef = useRef(0);
  const skipAutoScrollUntilRef = useRef(0);
  // 目录
  const catalogs = useAppSelector((state) => state.book.catalogs);
  const pageInfos = useAppSelector((state) => state.book.pageInfos);
  // 选中的目录
  const activeCatalog = useAppSelector((state) => state.book.activeCatalog);
  // 目录配置是否已改变
  const confChanged = useAppSelector((state) => state.book.confChanged);
  // 展开的目录
  const expandedCatalogs = useAppSelector(
    (state) => state.book.expandedCatalogs,
  );
  const catalogsLoadVersion = useAppSelector(
    (state) => state.book.catalogsLoadVersion,
  );
  const skipAutoScrollVersion = useAppSelector(
    (state) => state.book.skipAutoScrollVersion,
  );
  const activeBoardId = useAppSelector((state) => {
    const { workFrame } = state;
    const splitPanels = workFrame.splitPanels;
    if (isEmpty(splitPanels)) return "";
    const activePanel =
      splitPanels.find((p) => p.id === workFrame.activePanelId) ||
      head(splitPanels);
    const activeTab = activePanel.tabs.find(
      (t) => t.id === activePanel.activeTabId,
    );
    return activeTab?.boardId || "";
  });
  const dispatch = useAppDispatch();

  const parentIdMap = useMemo(() => {
    return new Map(pageInfos.map((p) => [p.id, p.parentId || ""] as const));
  }, [pageInfos]);

  const activeAncestors = useMemo(() => {
    const set = new Set<string>();
    if (!activeCatalog) return set;
    let current = parentIdMap.get(activeCatalog);
    while (current) {
      set.add(current);
      current = parentIdMap.get(current);
    }
    return set;
  }, [activeCatalog, parentIdMap]);

  useEffect(() => {
    const catalogMissing =
      !!activeCatalog &&
      activeCatalog !== "new" &&
      !parentIdMap.has(activeCatalog);
    const activeBoardInTree =
      !!activeBoardId &&
      activeBoardId !== "new" &&
      parentIdMap.has(activeBoardId);

    // 已删除文件不要继续当作选中项；当前页还在目录里时改选当前页
    if (!activeBoardInTree) {
      if (catalogMissing) {
        dispatch(onSelectCatalog(""));
      }
      return;
    }
    if (catalogMissing || activeCatalog !== activeBoardId) {
      dispatch(onSelectCatalog(activeBoardId));
    }

    const nextExpanded = new Set<string>();
    expandedCatalogs.forEach((k) => nextExpanded.add(String(k)));
    let currentParentId = parentIdMap.get(activeBoardId) || "";
    while (currentParentId) {
      nextExpanded.add(currentParentId);
      currentParentId = parentIdMap.get(currentParentId) || "";
    }
    const nextExpandedArr = Array.from(nextExpanded);
    if (
      nextExpandedArr.length !== expandedCatalogs.length ||
      expandedCatalogs.some((k) => !nextExpanded.has(String(k)))
    ) {
      dispatch(onUpdatedExpandedCalalogs(nextExpandedArr));
    }
    // 移除 expandedCatalogs 依赖，只在 activeBoardId 变化时计算展开
  }, [activeBoardId, activeCatalog, dispatch, parentIdMap]);

  useEffect(() => {
    if (!activeCatalog) return;
    const root = containerRef.current;
    if (!root) return;

    if (isManualActionRef.current) {
      isManualActionRef.current = false;
      prevActiveCatalogRef.current = activeCatalog;
      prevExpandedCatalogsRef.current = expandedCatalogs;
      return;
    }

    if (
      skipAutoScrollVersion > 0 &&
      skipAutoScrollVersion !== lastSkipAutoScrollVersionRef.current
    ) {
      lastSkipAutoScrollVersionRef.current = skipAutoScrollVersion;
      skipAutoScrollUntilRef.current = Date.now() + 1000;
    }

    if (Date.now() < skipAutoScrollUntilRef.current) {
      prevActiveCatalogRef.current = activeCatalog;
      prevExpandedCatalogsRef.current = expandedCatalogs;
      return;
    }

    const prevActiveCatalog = prevActiveCatalogRef.current;
    const prevExpandedCatalogs = prevExpandedCatalogsRef.current;
    prevActiveCatalogRef.current = activeCatalog;
    prevExpandedCatalogsRef.current = expandedCatalogs;

    const isSameExpandedCatalogs = (() => {
      if (prevExpandedCatalogs.length !== expandedCatalogs.length) return false;
      const set = new Set(prevExpandedCatalogs.map((k) => String(k)));
      for (const k of expandedCatalogs) {
        if (!set.has(String(k))) return false;
      }
      return true;
    })();

    if (prevActiveCatalog === activeCatalog && isSameExpandedCatalogs) {
      return;
    }

    // 尝试多次滚动，确保在展开动画完成后能滚动到正确位置
    const tryScroll = () => {
      const selected = root.querySelector<HTMLElement>(
        ".ant-tree-treenode-selected",
      );
      if (selected) {
        selected.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    };

    // 立即尝试
    tryScroll();
    // 延时重试，适配展开动画
    const timer1 = setTimeout(tryScroll, 100);
    const timer2 = setTimeout(tryScroll, 300);
    const timer3 = setTimeout(tryScroll, 500);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
    };
  }, [
    activeCatalog,
    catalogsLoadVersion,
    expandedCatalogs,
    skipAutoScrollVersion,
  ]);

  // 移动目录
  const handleMoveCatalog = (
    originalId: string,
    targetId: string,
    dropToGap: boolean,
    dropPostion: number,
  ) => {
    dispatch(onMoveCatalog({ originalId, targetId, dropToGap, dropPostion }));
  };
  // 更新展开目录
  const handleUpdateExpandedCatalogs = (keys: Key[]) => {
    isManualActionRef.current = true;
    dispatch(onUpdatedExpandedCalalogs(keys));
  };

  // 选中目录
  const handlePreviewCatalog = (activeKey: string) => {
    if (activeKey === "new") {
      return;
    }
    isManualActionRef.current = true;
    dispatch(onSelectCatalog(activeKey));
    dispatch(onSwitchBoard(activeKey));
  };

  const handleOpenCatalog = (activeKey: string) => {
    if (activeKey === "new") {
      return;
    }
    isManualActionRef.current = true;
    dispatch(onSelectCatalog(activeKey));
    dispatch(onOpenBoard(activeKey));
  };

  // 保存目录配置
  const handleSaveCatalogsConf = () => {
    if (confChanged) {
      dispatch(onSaveCatalogsConf({ activeCatalog: "" }));
    }
  };

  const eventElement = (target: EventTarget | null) => {
    if (target instanceof Element) return target;
    if (target instanceof Node) return target.parentElement;
    return null;
  };

  const openContextMenu = (
    event: { clientX: number; clientY: number; preventDefault: () => void },
    target: { variant: "file" | "paste"; boardId: string; boardName: string },
  ) => {
    event.preventDefault();
    const boardOk = !!target.boardId && target.boardId !== "new";
    if (target.variant === "paste" && !boardOk) return;
    const seq = ++menuSeqRef.current;
    setContextMenu({
      seq,
      x: event.clientX,
      y: event.clientY,
      boardId: target.boardId,
      boardName: target.boardName,
      variant: target.variant,
    });
  };

  const handleContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    const element = eventElement(event.target);
    const row = element?.closest(".ant-tree-treenode");
    if (row) {
      // 文件名所在的内容区由树的 onRightClick 打开，避免同一个右键弹出两个菜单。
      if (element?.closest(".ant-tree-node-content-wrapper")) {
        return;
      }
      const holder = row.querySelector("[data-catalog-id]");
      const boardId = holder?.getAttribute("data-catalog-id") || "";
      if (!boardId) return;
      openContextMenu(event, {
        variant: "file",
        boardId,
        boardName: holder?.getAttribute("data-catalog-name") || "",
      });
      return;
    }
    openContextMenu(event, {
      variant: "paste",
      boardId: activeCatalog || "",
      boardName: "",
    });
  };

  return (
    <div
      ref={containerRef}
      onMouseLeave={() => {
        handleSaveCatalogsConf();
      }}
      onContextMenu={handleContextMenu}
      className={classNames(styles.container)}
    >
      <LevelTree<Book.CatalogTreeNode>
        treeData={book.catalogsToTreeData(
          catalogs,
          (catalog) => (
            <FileItem
              fileInfo={catalog}
              onPreview={handlePreviewCatalog}
              onOpen={handleOpenCatalog}
            />
          ),
          (catalog) => {
            if (
              activeAncestors.has(catalog.id) &&
              !expandedCatalogs.includes(catalog.id)
            ) {
              return "files-directory-ancestor";
            }
            return "";
          },
        )}
        onExpand={handleUpdateExpandedCatalogs}
        expandedKeys={expandedCatalogs}
        showLine={true}
        activeKey={activeCatalog}
        onRightClick={(info) => {
          info.event.stopPropagation();
          openContextMenu(info.event, {
            variant: "file",
            boardId: String(info.node.id || info.node.key || ""),
            boardName: info.node.name || "",
          });
        }}
        onDrop={(info) => {
          handleMoveCatalog(
            info.dragNode.id,
            info.node.id,
            info.dropToGap,
            info.dropPosition,
          );
        }}
      />
      {contextMenu ? (
        <FileRightMenu
          key={contextMenu.seq}
          boardId={contextMenu.boardId}
          boardName={contextMenu.boardName}
          variant={contextMenu.variant}
          point={{ x: contextMenu.x, y: contextMenu.y }}
          onClose={() => {
            setContextMenu((current) =>
              current?.seq === contextMenu.seq ? null : current,
            );
          }}
        />
      ) : null}
    </div>
  );
};

export default FilesDirectory;
