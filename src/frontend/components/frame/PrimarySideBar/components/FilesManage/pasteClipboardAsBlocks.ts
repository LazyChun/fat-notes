/**
 * 把系统剪切板里的图片、视频、文本和办公文件粘贴成卡片。
 * 图片 / 视频走缓存，文本写成 Markdown，办公文件按各卡片已支持的格式引用原路径。
 */
import { message } from "antd";
import { getPluginBoardApi } from "@/pluginSdk/pluginBoardBridge";
import { buildImageBlock } from "@/utils/picCard";
import {
  onAcceptBoardSnapshot,
  onAddBlockToBoard,
  wasBoardDirty,
} from "reducers/board/boardSlice";
import { onSelectCatalog } from "reducers/book/bookSlice";
import { onOpenBoard } from "reducers/frame/workSlice";
import store from "reducers/store";
import { basic, block as blockUtils, board as boardUtils } from "utils";

type PasteKind =
  | "image"
  | "video"
  | "markdown"
  | "excel"
  | "word"
  | "ppt"
  | "pdf";

interface ClipboardPasteItem {
  kind: PasteKind;
  fileName?: string;
  cacheKey?: string;
  ext?: string;
  text?: string;
  filePath?: string;
  fileType?: string;
}

interface ClipboardTakeResult {
  items?: ClipboardPasteItem[];
  errors?: string[];
  truncated?: boolean;
  limit?: number;
}

const BLOCK_TYPE: Record<PasteKind, string> = {
  image: "pic",
  video: "video",
  markdown: "markdown",
  excel: "excel",
  word: "word",
  ppt: "ppt",
  pdf: "pdf",
};

let pasting = false;
let pasteableCache: { at: number; value: boolean } | null = null;
let pendingPeek: Promise<boolean> | null = null;
const PEEK_CACHE_MS = 1000;

const t = (id: string, values?: Record<string, string | number>) => {
  return window.i18n?.text(id, values) || id;
};

const titleFromFileName = (fileName?: string) => {
  const name = String(fileName || "").trim();
  if (!name) return undefined;
  return name.replace(/\.[^.]+$/, "") || name;
};

const titleFromText = (text: string) => {
  const line =
    text
      .split(/\r?\n/)
      .map((item) => item.trim())
      .find(Boolean) || "";
  const cleaned = line.replace(/^#+\s*/, "").trim();
  if (!cleaned) return undefined;
  return cleaned.length > 40 ? `${cleaned.slice(0, 40)}` : cleaned;
};

const loadBlocks = async (boardId: string) => {
  const loaded = store
    .getState()
    .board.boards.find((item) => item.id === boardId);
  if (loaded) {
    return loaded.blocks || [];
  }
  const resp = await $.post<Blocksboard.Details>("app/board/fetchBoard", {
    id: boardId,
  });
  if (!resp.isOk) {
    throw new Error(resp.message || "fetch board failed");
  }
  return resp.data?.blocks || [];
};

const mergeSaved = (draft: Block.Item, saved?: Block.Item | null) => {
  if (!saved?.id) {
    throw new Error("add block failed");
  }
  return {
    ...draft,
    ...saved,
    id: saved.id,
    boardId: draft.boardId,
    type: draft.type,
    title: draft.title ?? saved.title,
    layout: saved.layout?.w ? saved.layout : draft.layout,
    options: draft.options,
  };
};

const persistBlock = async (draft: Block.Item) => {
  const pluginApi = getPluginBoardApi(draft.boardId);
  if (pluginApi?.createCard) {
    const saved = (await pluginApi.createCard(draft)) as Block.Item;
    return mergeSaved(draft, saved);
  }
  const resp = await $.post<Block.Item>("app/block/addBlock", draft);
  if (!resp.isOk || !resp.data) {
    throw new Error(resp.message || "add block failed");
  }
  return mergeSaved(draft, resp.data);
};

const buildDraft = (
  boardId: string,
  payload: ClipboardPasteItem,
  occupied: Array<{ layout?: { x?: number; y?: number; w?: number; h?: number } }>,
) => {
  const type = BLOCK_TYPE[payload.kind];
  if (!type) return null;
  if (payload.kind === "image") {
    if (!payload.cacheKey || !payload.ext) return null;
    const pos = boardUtils.findOpenLayout(
      occupied,
      boardUtils.getBlockW(type),
      boardUtils.getBlockH(type),
    );
    return buildImageBlock({
      boardId,
      x: pos.x,
      y: pos.y,
      fileName: payload.fileName,
      cacheKey: payload.cacheKey,
      ext: payload.ext,
    });
  }

  const w = boardUtils.getBlockW(type);
  const h = boardUtils.getBlockH(type);
  const pos = boardUtils.findOpenLayout(occupied, w, h);
  const draft = blockUtils.createNewBlock(
    {
      i: basic.uuid(),
      x: pos.x,
      y: pos.y,
      w,
      h,
    },
    type,
    boardId,
  );
  const title =
    payload.kind === "markdown" && !payload.fileName
      ? titleFromText(payload.text || "")
      : titleFromFileName(payload.fileName);
  if (title) {
    draft.title = title;
  }

  if (payload.kind === "video") {
    if (!payload.cacheKey || !payload.ext) return null;
    draft.options = {
      ...draft.options,
      video: {
        ...draft.options?.video,
        cacheKey: payload.cacheKey,
        ext: payload.ext,
        fileName: payload.fileName,
        fit: "contain",
        autoplay: false,
        loop: false,
        muted: false,
      },
    };
    return draft;
  }

  if (payload.kind === "markdown") {
    const content = String(payload.text || "");
    if (!content.trim()) return null;
    draft.options = {
      ...draft.options,
      markdown: {
        ...draft.options?.markdown,
        content,
      },
    };
    return draft;
  }

  const filePath = String(payload.filePath || "").trim();
  if (!filePath) return null;
  if (payload.kind === "excel") {
    draft.options = {
      ...draft.options,
      excel: {
        ...draft.options?.excel,
        storageType: "file",
        fileType: payload.fileType || "xlsx",
        filePath,
        content: "",
      },
    };
    return draft;
  }
  if (payload.kind === "word") {
    draft.options = {
      ...draft.options,
      word: {
        ...draft.options?.word,
        storageType: "file",
        fileType: payload.fileType || "docx",
        filePath,
        content: "",
      },
    };
    return draft;
  }
  if (payload.kind === "ppt") {
    draft.options = {
      ...draft.options,
      ppt: {
        ...draft.options?.ppt,
        storageType: "file",
        fileType: payload.fileType || "pptx",
        filePath,
        content: "",
      },
    };
    return draft;
  }
  draft.options = {
    ...draft.options,
    pdf: {
      ...draft.options?.pdf,
      filePath,
      content: "",
    },
  };
  return draft;
};

const finishMessage = (
  key: string,
  created: number,
  errors: string[],
  truncated: boolean,
  limit: number,
) => {
  if (created <= 0) {
    const content = errors[0] || t("file.manage.paste.empty");
    if (errors.length) {
      message.error({ content, key });
      return;
    }
    message.info({ content, key });
    return;
  }
  if (errors.length) {
    const detail = errors[0].replace(/\{/g, "(").replace(/\}/g, ")");
    message.warning({
      content: t("file.manage.paste.partial", {
        count: created,
        detail,
      }),
      key,
    });
    return;
  }
  if (truncated) {
    message.success({
      content: t("file.manage.paste.truncated", { count: created, limit }),
      key,
    });
    return;
  }
  message.success({
    content: t("file.manage.paste.success", { count: created }),
    key,
  });
};

export const getPasteableCache = () => {
  if (!pasteableCache) return null;
  if (Date.now() - pasteableCache.at >= PEEK_CACHE_MS) return null;
  return pasteableCache.value;
};

export const peekClipboardPasteable = () => {
  const now = Date.now();
  if (pasteableCache && now - pasteableCache.at < PEEK_CACHE_MS) {
    return Promise.resolve(pasteableCache.value);
  }
  if (pendingPeek) {
    return pendingPeek;
  }
  pendingPeek = (async () => {
    try {
      const resp = await $.post<{ pasteable?: boolean }>("app/clipboard/peek");
      const value = !!(resp.isOk && resp.data?.pasteable);
      pasteableCache = { at: Date.now(), value };
      return value;
    } catch (error) {
      console.error(error);
      return false;
    } finally {
      pendingPeek = null;
    }
  })();
  return pendingPeek;
};

export const pasteClipboardAsBlocks = async (boardId: string) => {
  if (!boardId || boardId === "new" || pasting) {
    return;
  }
  pasting = true;
  const messageKey = `file-paste-${boardId}`;
  message.loading({
    content: t("file.manage.paste.creating"),
    key: messageKey,
    duration: 0,
  });
  try {
    const resp = await $.post<ClipboardTakeResult>("app/clipboard/take");
    if (!resp.isOk || !resp.data) {
      message.error({
        content: resp.message || t("file.manage.paste.failed"),
        key: messageKey,
      });
      return;
    }
    const payloads = resp.data.items || [];
    const errors = [...(resp.data.errors || [])];
    const dirtyBefore = wasBoardDirty(store.getState(), boardId);
    const existing = await loadBlocks(boardId);
    const occupied = blockUtils
      .filterBoardBlocks(existing)
      .map((item) => ({ layout: item.layout }));
    let created = 0;
    for (const payload of payloads) {
      const draft = buildDraft(boardId, payload, occupied);
      if (!draft) {
        continue;
      }
      try {
        const saved = await persistBlock(draft);
        occupied.push({ layout: saved.layout });
        store.dispatch(onAddBlockToBoard(saved));
        created += 1;
      } catch (error) {
        console.error(error);
        errors.push(t("file.manage.paste.failed"));
      }
    }
    if (created > 0 && !dirtyBefore) {
      store.dispatch(onAcceptBoardSnapshot(boardId));
    }
    if (created > 0) {
      store.dispatch(onSelectCatalog(boardId));
      void store.dispatch(onOpenBoard(boardId));
    }
    finishMessage(
      messageKey,
      created,
      errors,
      !!resp.data.truncated,
      Number(resp.data.limit) || created,
    );
  } catch (error) {
    console.error(error);
    message.error({
      content: t("file.manage.paste.failed"),
      key: messageKey,
    });
  } finally {
    pasting = false;
  }
};
