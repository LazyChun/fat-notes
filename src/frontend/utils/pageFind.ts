/** 页内查找：在指定根节点内收集文本匹配 Range，并用 CSS Highlight 高亮 */

export const FIND_MATCH_HIGHLIGHT = "fat-find-match";
export const FIND_CURRENT_HIGHLIGHT = "fat-find-current";

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "TEXTAREA",
  "INPUT",
  "SELECT",
  "OPTION",
]);

const collectTextNodes = (root: HTMLElement): Text[] => {
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
      if (parent.closest("[data-fat-find-bar]")) {
        return NodeFilter.FILTER_REJECT;
      }
      if (!node.nodeValue || !node.nodeValue.trim()) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let current = walker.nextNode();
  while (current) {
    nodes.push(current as Text);
    current = walker.nextNode();
  }
  return nodes;
};

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const collectMatchRanges = (
  root: HTMLElement,
  keyword: string,
  matchCase: boolean,
): Range[] => {
  if (!keyword) return [];
  const flags = matchCase ? "g" : "gi";
  let pattern: RegExp;
  try {
    pattern = new RegExp(escapeRegExp(keyword), flags);
  } catch {
    return [];
  }

  const ranges: Range[] = [];
  for (const textNode of collectTextNodes(root)) {
    const text = textNode.nodeValue || "";
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text)) !== null) {
      if (!match[0]) {
        pattern.lastIndex += 1;
        continue;
      }
      const range = document.createRange();
      range.setStart(textNode, match.index);
      range.setEnd(textNode, match.index + match[0].length);
      ranges.push(range);
      if (match.index === pattern.lastIndex) {
        pattern.lastIndex += 1;
      }
    }
  }
  return ranges;
};

export const clearFindHighlights = () => {
  const highlights = (CSS as any)?.highlights;
  if (!highlights?.delete) return;
  highlights.delete(FIND_MATCH_HIGHLIGHT);
  highlights.delete(FIND_CURRENT_HIGHLIGHT);
};

export const applyFindHighlights = (
  ranges: Range[],
  currentIndex: number,
): boolean => {
  const HighlightCtor = (window as any).Highlight;
  const highlights = (CSS as any)?.highlights;
  if (!HighlightCtor || !highlights?.set) {
    clearFindHighlights();
    return false;
  }
  if (!ranges.length) {
    clearFindHighlights();
    return true;
  }
  highlights.set(FIND_MATCH_HIGHLIGHT, new HighlightCtor(...ranges));
  const current = ranges[currentIndex];
  if (current) {
    highlights.set(FIND_CURRENT_HIGHLIGHT, new HighlightCtor(current));
  } else {
    highlights.delete(FIND_CURRENT_HIGHLIGHT);
  }
  return true;
};

export const scrollRangeIntoView = (range: Range) => {
  try {
    const rect = range.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      const node = range.startContainer;
      const el =
        node.nodeType === Node.ELEMENT_NODE
          ? (node as Element)
          : node.parentElement;
      el?.scrollIntoView({ block: "center", inline: "nearest" });
      return;
    }
    const padding = 80;
    const inView =
      rect.top >= padding &&
      rect.bottom <= window.innerHeight - padding &&
      rect.left >= 0 &&
      rect.right <= window.innerWidth;
    if (!inView) {
      const node = range.startContainer;
      const el =
        node.nodeType === Node.ELEMENT_NODE
          ? (node as Element)
          : node.parentElement;
      el?.scrollIntoView({ block: "center", inline: "nearest" });
    }
  } catch {
    // ignore
  }
};

/** 无 CSS Highlight 时，用 Selection 标出当前匹配 */
export const selectRangeFallback = (range: Range | undefined) => {
  const selection = window.getSelection();
  if (!selection || !range) return;
  selection.removeAllRanges();
  selection.addRange(range);
};
