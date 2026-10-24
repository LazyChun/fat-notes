/** 全局搜索命中功能卡片后，把搜索文本填进指定输入框 */

export interface BlockInputFillRequest {
  blockId: string;
  value: string;
  /** 同时作为创建时间，用于过期判断 */
  nonce: number;
}

const FILL_TTL_MS = 60_000;

type FillListener = (req: BlockInputFillRequest) => void;

let pending: BlockInputFillRequest | null = null;
const listeners = new Set<FillListener>();

export const requestBlockInputFill = (blockId: string, value: string) => {
  const id = String(blockId || "").trim();
  if (!id) return;
  const req: BlockInputFillRequest = {
    blockId: id,
    value: String(value ?? ""),
    nonce: Date.now(),
  };
  pending = req;
  listeners.forEach((listener) => listener(req));
};

export const getPendingBlockInputFill = (blockId: string) => {
  if (!pending || pending.blockId !== blockId) return null;
  if (Date.now() - pending.nonce > FILL_TTL_MS) {
    pending = null;
    return null;
  }
  return pending;
};

export const subscribeBlockInputFill = (listener: FillListener) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
