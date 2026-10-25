import { BlockType } from "enums";

/** 已打开页面上的功能卡片查询匹配。未保存的规则也能立刻被搜到。 */

export interface FunctionSearchMatchRule {
  id: string;
  blockId: string;
  pattern: string;
}

export interface LoadedSearchBoard {
  id: string;
  name?: string;
  blocks?: Block.Item[];
}

export interface FunctionInputSearchHit {
  id: string;
  name: string;
  desc: string;
  score: number;
  payload: Record<string, string>;
}

const INPUT_MATCH_SCORE = 0.85;

const cleanTitle = (raw?: string) => {
  const text = String(raw || "").trim();
  if (!text || text.startsWith("block.")) return "";
  return text;
};

export const safeRegexTest = (pattern: string, query: string) => {
  const source = String(pattern || "").trim();
  const text = String(query || "").trim();
  if (!source || !text || source.length > 300 || text.length > 300) return false;
  try {
    return new RegExp(source, "i").test(text);
  } catch {
    return false;
  }
};

export const isValidSearchPattern = (pattern: string) => {
  const source = String(pattern || "").trim();
  if (!source || source.length > 300) return false;
  try {
    // 与搜索时一致，使用忽略大小写
    new RegExp(source, "i");
    return true;
  } catch {
    return false;
  }
};

export const normalizeSearchMatchRules = (
  raw: unknown,
): FunctionSearchMatchRule[] => {
  if (!Array.isArray(raw)) return [];
  const rules: FunctionSearchMatchRule[] = [];
  raw.forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    const record = item as Record<string, unknown>;
    const blockId = String(record.blockId || "").trim();
    const pattern = String(record.pattern || "").trim();
    if (!blockId || !pattern) return;
    const id = String(record.id || "").trim() || `${blockId}-${index}`;
    rules.push({ id, blockId, pattern });
  });
  return rules;
};

const layoutBoxesOf = (item: Block.Item): BlockOptions.ItemsBox[] => {
  const options = item.options;
  if (!options) return [];
  switch (item.type) {
    case BlockType.blockPanel:
      return options.panel?.box ? [options.panel.box] : [];
    case BlockType.mainPanel:
      return options.mainPanel?.box ? [options.mainPanel.box] : [];
    case BlockType.secondaryPanel:
      return options.secondaryPanel?.box ? [options.secondaryPanel.box] : [];
    case BlockType.primarySidebar:
      return options.primarySidebar?.box ? [options.primarySidebar.box] : [];
    case BlockType.statusBar:
      return options.statusBar?.box ? [options.statusBar.box] : [];
    case BlockType.functionPanel:
      return options.functionPanel?.box ? [options.functionPanel.box] : [];
    case BlockType.modal:
      return options.modal?.box ? [options.modal.box] : [];
    case BlockType.drawer:
      return options.drawer?.box ? [options.drawer.box] : [];
    case BlockType.form:
      return options.form?.box ? [options.form.box] : [];
    case BlockType.group:
      return options.group?.box ? [options.group.box] : [];
    case BlockType.message:
      return options.message?.contentItemsBox
        ? [options.message.contentItemsBox]
        : [];
    case BlockType.notification:
      return options.notification?.descriptionItemsBox
        ? [options.notification.descriptionItemsBox]
        : [];
    case BlockType.tabs:
      return options.tabs?.boxs || [];
    case BlockType.scene:
      return options.scene?.boxs || [];
    case BlockType.splitter:
      return (options.splitter?.panels || [])
        .map((panel) => panel.box)
        .filter((box): box is BlockOptions.ItemsBox => !!box);
    case BlockType.carousel:
      return options.carousel?.slides || [];
    default:
      return [];
  }
};

/** 功能卡片内的输入框，包含分组、页签等嵌套容器里的输入框 */
export const collectFunctionInputBlocks = (
  blocks: Block.Item[],
  panel: Block.Item,
): Block.Item[] => {
  const byId = new Map(blocks.map((block) => [block.id, block]));
  const inputs: Block.Item[] = [];
  const seen = new Set<string>();
  const walk = (box?: BlockOptions.ItemsBox) => {
    for (const rel of box?.blocks || []) {
      const id = String(rel?.id || "");
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const child = byId.get(id);
      if (!child) continue;
      if (child.type === BlockType.input) inputs.push(child);
      layoutBoxesOf(child).forEach(walk);
    }
  };
  layoutBoxesOf(panel).forEach(walk);
  return inputs;
};

export const inputBlockLabel = (block: Block.Item, index: number) => {
  const title = cleanTitle(block.title);
  if (title) return title;
  const input = block.options?.input;
  const label = [input?.formItemLabel, input?.placeholder, input?.varName]
    .map((value) => String(value || "").trim())
    .find(Boolean);
  if (label) return label;
  return `输入框 ${index + 1}`;
};

const functionDisplayName = (panel: Block.Item, boardName: string) => {
  return (
    cleanTitle(panel.title) ||
    cleanTitle(panel.defaultTitle) ||
    boardName ||
    panel.id
  );
};

export const matchLoadedFunctionInputs = (
  boards: LoadedSearchBoard[],
  query: string,
): FunctionInputSearchHit[] => {
  const text = String(query || "").trim();
  if (!text) return [];
  const hits: FunctionInputSearchHit[] = [];
  for (const board of boards) {
    const blocks = board.blocks || [];
    if (!board.id || blocks.length === 0) continue;
    const panels = blocks.filter((block) => block.type === BlockType.functionPanel);
    for (const panel of panels) {
      const rules = normalizeSearchMatchRules(
        panel.options?.functionPanel?.searchMatches,
      );
      if (rules.length === 0) continue;
      const inputs = collectFunctionInputBlocks(blocks, panel);
      const inputMap = new Map(inputs.map((input, index) => [input.id, { input, index }]));
      const matchedBlocks = new Set<string>();
      for (const rule of rules) {
        if (matchedBlocks.has(rule.blockId)) continue;
        if (!inputMap.has(rule.blockId)) continue;
        if (!safeRegexTest(rule.pattern, text)) continue;
        matchedBlocks.add(rule.blockId);
        const found = inputMap.get(rule.blockId);
        const label = found
          ? inputBlockLabel(found.input, found.index)
          : rule.blockId;
        const name = functionDisplayName(panel, String(board.name || "").trim());
        hits.push({
          id: `func-input:${board.id}:${panel.id}:${rule.blockId}`,
          name,
          desc: label ? `${label} · ${text}` : text,
          score: INPUT_MATCH_SCORE,
          payload: {
            fileId: board.id,
            boardId: board.id,
            funcId: panel.id,
            blockId: rule.blockId,
            fillValue: text,
          },
        });
      }
    }
  }
  return hits;
};
