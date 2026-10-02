import { DDManager } from "gridstack";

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

export default {
  ensureGridStackDragLockGuard,
};
