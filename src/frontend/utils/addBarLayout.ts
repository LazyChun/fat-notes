/**
 * 组件添加栏布局：分类、组件、功能的排序与隐藏
 *
 * @author By AICode
 * @date 2026-10-11
 */

import { getBlockCategories, getBlockCategoryTitle } from "@/pluginSdk/registry";

// 未写入顺序的项排在已排序项之后 - By AICode
const UNORDERED_RANK = Number.MAX_SAFE_INTEGER;

// 宿主内置分类的默认顺序。插件分类通过 registerBlockCategory 插入，不写在这里。
export const DEFAULT_ADD_BAR_CATEGORY_ORDER = [
  "chart",
  "window",
  "layout",
  "ai",
  "data",
  "filter",
  "form",
  "office",
  "modal",
  "plugin",
  "other",
];

// 内置顺序加上当前已注册的插件分类。同一锚点按注册先后依次排在后面。
const resolveCategoryOrder = (): string[] => {
  const registered = getBlockCategories();
  const registeredById = new Map(registered.map((item) => [item.id, item]));
  const order = [...DEFAULT_ADD_BAR_CATEGORY_ORDER];
  registered.forEach((item) => {
    if (!item.id || order.includes(item.id)) return;
    const anchor = item.after ? order.indexOf(item.after) : -1;
    let insertAt = order.length;
    if (anchor >= 0) {
      insertAt = anchor + 1;
      while (
        insertAt < order.length &&
        registeredById.get(order[insertAt])?.after === item.after
      ) {
        insertAt += 1;
      }
    } else {
      const otherIndex = order.indexOf("other");
      insertAt = otherIndex >= 0 ? otherIndex : order.length;
    }
    order.splice(insertAt, 0, item.id);
  });
  return order;
};

// 分类展示名：插件注册的标题优先，否则走宿主文案，都没有时回退 id
export function readAddBarCategoryName(
  category: string,
  text: (key: string) => string,
): string {
  const registered = getBlockCategoryTitle(category);
  if (registered) return registered;
  const key = `block.add.selector.${category}`;
  const translated = text(key);
  if (!translated || translated === key) return category;
  return translated;
}

export interface AddBarLayoutView {
  categoryOrder?: string[];
  hiddenCategories?: string[];
  componentOrder?: string[];
  hiddenComponents?: string[];
  functionOrder?: string[];
  hiddenFunctions?: string[];
}

export interface AddBarBlockRef {
  id: string;
  category: string;
}

// 按已保存顺序排列，顺序中没有的项保持原相对顺序并排在后面 - By AICode
export function sortBySavedOrder<T>(
  items: T[],
  order: string[] | undefined,
  getId: (item: T) => string,
): T[] {
  const rank = new Map((order || []).map((id, index) => [id, index]));
  return items
    .map((item, index) => ({
      item,
      index,
      rank: rank.has(getId(item))
        ? (rank.get(getId(item)) as number)
        : UNORDERED_RANK,
    }))
    .sort((left, right) => left.rank - right.rank || left.index - right.index)
    .map((entry) => entry.item);
}

// 当前目录并入已保存顺序：仍存在的旧项保持原顺序，新增项接在后面 - By AICode
export function mergeSavedOrder(
  saved: string[] | undefined,
  currentIds: string[],
): string[] {
  const current = new Set(currentIds);
  const seen = new Set<string>();
  const kept: string[] = [];
  (saved || []).forEach((id) => {
    if (!current.has(id) || seen.has(id)) return;
    seen.add(id);
    kept.push(id);
  });
  currentIds.forEach((id) => {
    if (seen.has(id)) return;
    seen.add(id);
    kept.push(id);
  });
  return kept;
}

// 默认分类里新出现的项插到默认顺序的位置，其余仍保持用户已保存的顺序
export function mergeCategoryOrder(
  saved: string[] | undefined,
  currentIds: string[],
): string[] {
  const current = new Set(currentIds);
  const savedSet = new Set(saved || []);
  const preferredOrder = resolveCategoryOrder();
  const missingDefaults = preferredOrder.filter(
    (category) => current.has(category) && !savedSet.has(category),
  );
  const base = mergeSavedOrder(saved, currentIds).filter(
    (id) => !missingDefaults.includes(id),
  );
  missingDefaults.forEach((category) => {
    const index = preferredOrder.indexOf(category);
    let insertAt = base.length;
    for (let i = index - 1; i >= 0; i -= 1) {
      const prevIndex = base.indexOf(preferredOrder[i]);
      if (prevIndex >= 0) {
        insertAt = prevIndex + 1;
        break;
      }
    }
    if (insertAt === base.length) {
      for (let i = index + 1; i < preferredOrder.length; i += 1) {
        const nextIndex = base.indexOf(preferredOrder[i]);
        if (nextIndex >= 0) {
          insertAt = nextIndex;
          break;
        }
      }
    }
    base.splice(insertAt, 0, category);
  });
  return base;
}

// 保存时留下当前目录中不存在的旧 id，避免未加载的插件项被清掉 - By AICode
export function keepUnknownIds(
  edited: string[],
  knownIds: ReadonlySet<string>,
  previous: string[] | undefined,
): string[] {
  const seen = new Set<string>();
  const next: string[] = [];
  edited.forEach((id) => {
    if (!knownIds.has(id) || seen.has(id)) return;
    seen.add(id);
    next.push(id);
  });
  (previous || []).forEach((id) => {
    if (knownIds.has(id) || seen.has(id)) return;
    seen.add(id);
    next.push(id);
  });
  return next;
}

// 只重排当前可见项，其余项留在原来的位置 - By AICode
export function applyVisibleOrder(
  fullOrder: string[],
  nextVisibleIds: string[],
): string[] {
  const visible = new Set(nextVisibleIds);
  const seen = new Set<string>();
  const queue = nextVisibleIds.filter((id) => {
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  const next = fullOrder.map((id) => {
    if (!visible.has(id)) return id;
    return queue.shift() || id;
  });
  queue.forEach((id) => {
    if (!next.includes(id)) next.push(id);
  });
  return next;
}

// 切换一个 id 是否隐藏 - By AICode
export function toggleHiddenId(
  ids: string[],
  id: string,
  hidden: boolean,
): string[] {
  if (hidden) {
    return ids.includes(id) ? ids : [...ids, id];
  }
  return ids.filter((item) => item !== id);
}

// 判断两个 id 列表是否相同 - By AICode
export function sameIdList(left: string[], right: string[]): boolean {
  return (
    left.length === right.length &&
    left.every((id, index) => id === right[index])
  );
}

// 分类是否被当前配置隐藏 - By AICode
export function isAddBarCategoryHidden(
  layout: AddBarLayoutView | null | undefined,
  category: string,
): boolean {
  if (!layout) return false;
  return (layout.hiddenCategories || []).includes(category);
}

// 组件是否隐藏；分类隐藏时其下组件一并隐藏 - By AICode
export function isAddBarComponentHidden(
  layout: AddBarLayoutView | null | undefined,
  item: AddBarBlockRef,
): boolean {
  if (!layout) return false;
  if (isAddBarCategoryHidden(layout, item.category)) return true;
  return (layout.hiddenComponents || []).includes(item.id);
}

// 按当前组件收集分类：先默认顺序，再追加未知分类 - By AICode
export function collectAddBarCategoryIds(items: AddBarBlockRef[]): string[] {
  const present = new Set(items.map((item) => item.category));
  const ordered = resolveCategoryOrder().filter((category) =>
    present.has(category),
  );
  const known = new Set<string>(ordered);
  const extras: string[] = [];
  items.forEach((item) => {
    if (known.has(item.category) || extras.includes(item.category)) return;
    extras.push(item.category);
  });
  return [...ordered, ...extras];
}

// 按分类默认顺序展开组件 id - By AICode
export function collectAddBarComponentIds(items: AddBarBlockRef[]): string[] {
  const categories = collectAddBarCategoryIds(items);
  const ids: string[] = [];
  categories.forEach((category) => {
    items.forEach((item) => {
      if (item.category === category) ids.push(item.id);
    });
  });
  return ids;
}

// 把首选顺序中尚未写入用户顺序的分类插到相邻分类旁边
const insertMissingPreferredCategories = (
  ordered: string[],
  present: Set<string>,
  hidden: Set<string>,
) => {
  const preferredOrder = resolveCategoryOrder();
  preferredOrder.forEach((category, index) => {
    if (!present.has(category) || hidden.has(category) || ordered.includes(category)) {
      return;
    }
    let insertAt = ordered.length;
    for (let i = index - 1; i >= 0; i -= 1) {
      const prevIndex = ordered.indexOf(preferredOrder[i]);
      if (prevIndex >= 0) {
        insertAt = prevIndex + 1;
        break;
      }
    }
    if (insertAt === ordered.length) {
      for (let i = index + 1; i < preferredOrder.length; i += 1) {
        const nextIndex = ordered.indexOf(preferredOrder[i]);
        if (nextIndex >= 0) {
          insertAt = nextIndex;
          break;
        }
      }
    }
    ordered.splice(insertAt, 0, category);
  });
};

// 得到添加栏要展示的分类和组件；未应用配置时保持原有分类顺序 - By AICode
export function groupVisibleAddBarBlocks<T extends AddBarBlockRef>(
  items: T[],
  layout: AddBarLayoutView | null | undefined,
): Array<{ category: string; items: T[] }> {
  if (!layout) {
    const groups = new Map<string, T[]>();
    items.forEach((item) => {
      const list = groups.get(item.category) || [];
      list.push(item);
      groups.set(item.category, list);
    });
    const preferred = resolveCategoryOrder().filter(
      (category) => (groups.get(category) || []).length > 0,
    );
    const known = new Set(preferred);
    groups.forEach((_items, category) => {
      if (!known.has(category)) preferred.push(category);
    });
    return preferred.map((category) => ({
      category,
      items: groups.get(category) || [],
    }));
  }

  const visible = items.filter((item) => !isAddBarComponentHidden(layout, item));
  const present = new Set(visible.map((item) => item.category));
  const hiddenCategories = new Set(layout.hiddenCategories || []);
  const ordered: string[] = [];
  const pushCategory = (category: string) => {
    if (!present.has(category) || hiddenCategories.has(category)) return;
    if (ordered.includes(category)) return;
    ordered.push(category);
  };
  (layout.categoryOrder || []).forEach(pushCategory);
  // 首选顺序里新增的分类插到它的位置，已经写进用户顺序的分类保持原位
  insertMissingPreferredCategories(ordered, present, hiddenCategories);
  visible.forEach((item) => pushCategory(item.category));
  return ordered.map((category) => ({
    category,
    items: sortBySavedOrder(
      visible.filter((item) => item.category === category),
      layout.componentOrder,
      (item) => item.id,
    ),
  }));
}

// 搜索结果里去掉被隐藏的组件，并按配置顺序排列 - By AICode
export function selectVisibleAddBarBlocks<T extends AddBarBlockRef>(
  items: T[],
  layout: AddBarLayoutView | null | undefined,
): T[] {
  if (!layout) return items;
  return sortBySavedOrder(
    items.filter((item) => !isAddBarComponentHidden(layout, item)),
    layout.componentOrder,
    (item) => item.id,
  );
}

// 功能列表去掉隐藏项，并按配置顺序排列 - By AICode
export function selectVisibleAddBarFunctions<T extends { funcId: string }>(
  items: T[],
  layout: AddBarLayoutView | null | undefined,
): T[] {
  if (!layout) return items;
  const hidden = new Set(layout.hiddenFunctions || []);
  return sortBySavedOrder(
    items.filter((item) => !hidden.has(item.funcId)),
    layout.functionOrder,
    (item) => item.funcId,
  );
}
