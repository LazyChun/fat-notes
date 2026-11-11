import store from "reducers/store";
import {
  onStartEditBlock,
  onUpdateConfigTime,
} from "reducers/block/blockEditSlice";

interface HoverTime {
  startTime?: string;
  endTime?: string;
  relativeTime?: string;
}

interface HoverPayload {
  item: Block.Item;
  time: HoverTime;
}

const payloads = new Map<string, () => HoverPayload>();
let pointerX = -1;
let pointerY = -1;
let listening = false;

const EDITING_SELECTOR = [
  "input",
  "textarea",
  "select",
  "[contenteditable='true']",
  "[contenteditable='']",
  "[role='textbox']",
  ".monaco-editor",
  ".cm-editor",
  ".xterm",
].join(", ");

const isEditableNode = (node: EventTarget | null) => {
  if (!(node instanceof HTMLElement)) {
    return false;
  }
  if (node.isContentEditable) {
    return true;
  }
  return !!node.closest(EDITING_SELECTOR);
};

// 焦点已经在输入框、富文本或代码编辑器里时，e 留给当前编辑，
// 也包括 Tab 进去的下一个可编辑控件，避免和卡片编辑抢键。
const isEditingText = (event: KeyboardEvent) => {
  return isEditableNode(event.target) || isEditableNode(document.activeElement);
};

const onPointerMove = (event: PointerEvent) => {
  pointerX = event.clientX;
  pointerY = event.clientY;
};

const onKeyDown = (event: KeyboardEvent) => {
  if (event.defaultPrevented || event.repeat || event.isComposing) {
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
    return;
  }
  if (event.key !== "e" && event.key !== "E") {
    return;
  }
  if (isEditingText(event)) {
    return;
  }
  const hit = document.elementFromPoint(pointerX, pointerY);
  const frame =
    hit instanceof Element ? hit.closest("[data-block-hover-edit]") : null;
  const id = frame?.getAttribute("data-block-hover-edit");
  if (!id) {
    return;
  }
  const getPayload = payloads.get(id);
  if (!getPayload) {
    return;
  }
  const { item, time } = getPayload();
  event.preventDefault();
  event.stopPropagation();
  store.dispatch(onStartEditBlock(item));
  store.dispatch(
    onUpdateConfigTime({
      startTime: time.startTime,
      endTime: time.endTime,
      relativeTime: time.relativeTime,
    }),
  );
};

const ensureListening = () => {
  if (listening) {
    return;
  }
  listening = true;
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("keydown", onKeyDown, true);
};

export const bindBlockHoverEdit = (
  id: string,
  getPayload: () => HoverPayload,
) => {
  payloads.set(id, getPayload);
  ensureListening();
  return () => {
    if (payloads.get(id) === getPayload) {
      payloads.delete(id);
    }
  };
};
