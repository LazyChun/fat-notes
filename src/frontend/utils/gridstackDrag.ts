import { DDManager, GridStack, GridStackNode } from "gridstack";

let guardInstalled = false;

/**
 * GridStack 在 dragstop/stop 回调抛错时，可能无法清掉全局 DDManager.mouseHandled，
 * 之后所有卡片的 mousedown 都会被直接 return，表现为“全部无法拖动”。
 * 在 mouseup 之后做一次兜底清理。
 */
const releaseStuckDragLock = () => {
  window.setTimeout(() => {
    if (!DDManager.mouseHandled) {
      return;
    }
    try {
      const drag = DDManager.dragElement as
        | {
            helper?: HTMLElement;
            el?: HTMLElement & {
              gridstackNode?: { grid?: { el?: HTMLElement } };
            };
          }
        | undefined;
      const helper = drag?.helper;
      if (helper) {
        helper.classList.remove("ui-draggable-dragging");
        helper.style.pointerEvents = "";
        helper.style.position = "";
        helper.style.willChange = "";
      }
      drag?.el?.gridstackNode?.grid?.el?.classList.remove("grid-stack-dragging");
    } catch {
      // ignore cleanup errors
    }
    delete (DDManager as { dragElement?: unknown }).dragElement;
    delete (DDManager as { dropElement?: unknown }).dropElement;
    delete (DDManager as { mouseHandled?: boolean }).mouseHandled;
  }, 0);
};

export const ensureGridStackDragLockGuard = () => {
  if (guardInstalled || typeof window === "undefined") {
    return;
  }
  guardInstalled = true;
  window.addEventListener("mouseup", releaseStuckDragLock, true);
  window.addEventListener("touchend", releaseStuckDragLock, true);
  window.addEventListener("blur", releaseStuckDragLock);
};

/**
 * contains() 对子孙节点也返回 true，但 removeChild / insertBefore 只接受直接子节点。
 * GridStack 拖进功能卡片等嵌套网格后，节点仍在容器内部却不再是直接子节点，
 * React 提交删除时会抛 NotFoundError，整页白屏。
 */
export const patchGridContainerDom = (container: HTMLElement) => {
  const origRemoveChild = container.removeChild.bind(container);
  const origInsertBefore = container.insertBefore.bind(container);

  container.removeChild = function (child: Node): Node {
    if (child.parentNode !== container) {
      return child;
    }
    try {
      return origRemoveChild(child);
    } catch {
      return child;
    }
  } as typeof container.removeChild;

  container.insertBefore = function (
    newChild: Node,
    refChild: Node | null,
  ): Node {
    const before =
      refChild && refChild.parentNode === container ? refChild : null;
    try {
      return origInsertBefore(newChild, before);
    } catch {
      return newChild;
    }
  } as typeof container.insertBefore;

  return () => {
    container.removeChild = origRemoveChild;
    container.insertBefore = origInsertBefore;
  };
};

/**
 * 嵌套 BlocksBox 在父卡片已经 makeWidget 之后才初始化时，
 * GridStack 会把它登记成 subgrid。之后内部拖拽只通知最外层仪表盘，
 * 并把节点挪到仍属于父容器的子孙位置。这里改回各自独立的网格。
 */
export const detachAccidentalSubGrid = (grid: GridStack) => {
  const parentNode = grid.parentGridNode;
  if (!parentNode) {
    return;
  }
  if (parentNode.subGrid === grid) {
    delete parentNode.subGrid;
  }
  parentNode.el?.classList.remove("grid-stack-sub-grid");
  delete grid.parentGridNode;
  grid.el?.classList.remove("grid-stack-nested");
};

export const isForeignGridDrag = (
  grid: GridStack,
  el?: HTMLElement | null,
) => {
  const node = (el as (HTMLElement & { gridstackNode?: GridStackNode }) | null)
    ?.gridstackNode;
  return !!node?.grid && node.grid !== grid;
};

/**
 * removeWidget 在节点已经不是本网格直接子节点时会直接 return，DOM 仍留在嵌套容器里。
 */
export const forceRemoveWidgetEl = (
  grid: GridStack,
  el?: HTMLElement | null,
) => {
  if (!el) {
    return;
  }
  if (!el.parentElement || el.parentElement === grid.el) {
    grid.removeWidget(el, true, false);
  }
  if (el.isConnected) {
    el.remove();
  }
};

export default {
  ensureGridStackDragLockGuard,
  patchGridContainerDom,
  detachAccidentalSubGrid,
  isForeignGridDrag,
  forceRemoveWidgetEl,
};
