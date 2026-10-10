/**
 * 组件添加栏配置编辑：调整分类、组件、功能的顺序和隐藏
 *
 * @author By AICode
 * @date 2026-10-11
 */
import React, { useEffect, useMemo, useState } from "react";
import { Button, Drawer, Form, Input, Spin, Tabs } from "antd";
import { useI18n } from "hooks";
import { board, requests } from "utils";
import { subscribe } from "@/pluginSdk/registry";
import type { AddBarLayoutItem } from "reducers/settings/componentConfSlice";
import {
  applyVisibleOrder,
  collectAddBarCategoryIds,
  collectAddBarComponentIds,
  keepUnknownIds,
  mergeSavedOrder,
  sameIdList,
  sortBySavedOrder,
  toggleHiddenId,
} from "@/utils/addBarLayout";
import SortableCheckList from "../SortableCheckList/SortableCheckList";
import styles from "./AddBarLayoutDrawer.less";

// 抽屉宽度 - By AICode
const DRAWER_WIDTH = 720;

interface FuncIndexItem {
  funcId: string;
  funcName?: string;
  description?: string;
  funcDesc?: string;
}

interface LayoutDraft {
  categoryOrder: string[];
  hiddenCategories: string[];
  componentOrder: string[];
  hiddenComponents: string[];
  functionOrder: string[];
  hiddenFunctions: string[];
}

export interface AddBarLayoutSubmitValues {
  name: string;
  description: string | null;
  categoryOrder: string[];
  hiddenCategories: string[];
  componentOrder: string[];
  hiddenComponents: string[];
  functionOrder: string[];
  hiddenFunctions: string[];
}

interface AddBarLayoutDrawerProps {
  open: boolean;
  item: AddBarLayoutItem | null;
  onCancel: () => void;
  onSubmit: (values: AddBarLayoutSubmitValues) => Promise<void>;
}

interface CatalogComponent {
  id: string;
  name: string;
  category: string;
}

// 读取当前可配置的组件，插件组件也包含在内 - By AICode
const readCatalogComponents = (
  text: (key: string) => string,
): CatalogComponent[] => {
  const seen = new Set<string>();
  const items: CatalogComponent[] = [];
  board.getBlockTypes({ includePlugin: true }).forEach((item) => {
    if (!item.id || seen.has(item.id)) return;
    seen.add(item.id);
    items.push({
      id: item.id,
      category: item.category,
      name: board.getBlockTypeName(item.type, text),
    });
  });
  return items;
};

// 分类展示名，没有文案时回退分类 id - By AICode
const readCategoryName = (category: string, text: (key: string) => string) => {
  const key = `block.add.selector.${category}`;
  const translated = text(key);
  if (!translated || translated === key) return category;
  return translated;
};

// 编辑一条添加栏配置 - By AICode
const AddBarLayoutDrawer: React.FC<AddBarLayoutDrawerProps> = (props) => {
  const { open, item, onCancel, onSubmit } = props;
  const i18n = useI18n();
  const [form] = Form.useForm<{ name: string; description?: string }>();
  const [draft, setDraft] = useState<LayoutDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [registryVersion, setRegistryVersion] = useState(0);
  const [funcs, setFuncs] = useState<FuncIndexItem[]>([]);
  const [funcsLoading, setFuncsLoading] = useState(false);
  const [funcsReady, setFuncsReady] = useState(false);
  const [componentKeyword, setComponentKeyword] = useState("");
  const [functionKeyword, setFunctionKeyword] = useState("");
  const openedKeyRef = React.useRef("");

  const editKey = open ? item?.id || "new" : "";

  useEffect(() => {
    const sub = subscribe(() => setRegistryVersion((version) => version + 1));
    return () => sub.dispose();
  }, []);

  const components = useMemo(
    () => readCatalogComponents(i18n.text),
    [i18n.locale, registryVersion],
  );
  const categoryIds = useMemo(
    () => collectAddBarCategoryIds(components),
    [components],
  );
  const componentIds = useMemo(
    () => collectAddBarComponentIds(components),
    [components],
  );
  const categorySignature = categoryIds.join("\n");
  const componentSignature = componentIds.join("\n");

  useEffect(() => {
    if (!editKey) {
      openedKeyRef.current = "";
      setDraft(null);
      setComponentKeyword("");
      setFunctionKeyword("");
      return;
    }
    const justOpened = openedKeyRef.current !== editKey;
    if (!justOpened) {
      setDraft((prev) => {
        if (!prev) return prev;
        const categoryOrder = mergeSavedOrder(prev.categoryOrder, categoryIds);
        const componentOrder = mergeSavedOrder(prev.componentOrder, componentIds);
        if (
          sameIdList(categoryOrder, prev.categoryOrder) &&
          sameIdList(componentOrder, prev.componentOrder)
        ) {
          return prev;
        }
        return { ...prev, categoryOrder, componentOrder };
      });
      return;
    }
    openedKeyRef.current = editKey;
    setComponentKeyword("");
    setFunctionKeyword("");
    form.setFieldsValue({
      name: item?.name || "",
      description: item?.description || "",
    });
    setDraft({
      categoryOrder: mergeSavedOrder(item?.categoryOrder, categoryIds),
      hiddenCategories: [...(item?.hiddenCategories || [])],
      componentOrder: mergeSavedOrder(item?.componentOrder, componentIds),
      hiddenComponents: [...(item?.hiddenComponents || [])],
      functionOrder: [...(item?.functionOrder || [])],
      hiddenFunctions: [...(item?.hiddenFunctions || [])],
    });
  }, [categoryIds, categorySignature, componentIds, componentSignature, editKey, form, item]);

  useEffect(() => {
    if (!open) {
      setFuncsReady(false);
      return;
    }
    let cancelled = false;
    setFuncsReady(false);
    setFuncsLoading(true);
    requests
      .get<FuncIndexItem[]>("/app/func/listFuncs")
      .then((resp) => {
        if (cancelled) return;
        setFuncs(resp.isOk && Array.isArray(resp.data) ? resp.data : []);
      })
      .catch(() => {
        if (!cancelled) setFuncs([]);
      })
      .finally(() => {
        if (!cancelled) {
          setFuncsLoading(false);
          setFuncsReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const funcSignature = funcs.map((func) => func.funcId).join("\n");

  useEffect(() => {
    if (!editKey || !funcsReady) return;
    const ids = funcs.map((func) => func.funcId);
    setDraft((prev) => {
      if (!prev) return prev;
      const functionOrder = mergeSavedOrder(prev.functionOrder, ids);
      if (sameIdList(functionOrder, prev.functionOrder)) return prev;
      return { ...prev, functionOrder };
    });
  }, [editKey, funcSignature, funcs, funcsReady]);

  const hiddenCategorySet = useMemo(
    () => new Set(draft?.hiddenCategories || []),
    [draft?.hiddenCategories],
  );

  const componentKeywordText = componentKeyword.trim().toLowerCase();
  const functionKeywordText = functionKeyword.trim().toLowerCase();

  const categoryRows = useMemo(() => {
    if (!draft) return [];
    return sortBySavedOrder(
      categoryIds.map((id) => ({ id, category: id })),
      draft.categoryOrder,
      (entry) => entry.id,
    ).map((entry) => ({
      id: entry.id,
      title: readCategoryName(entry.id, i18n.text),
      hidden: hiddenCategorySet.has(entry.id),
    }));
  }, [categoryIds, draft, hiddenCategorySet, i18n]);

  const componentGroups = useMemo(() => {
    if (!draft) return [];
    return categoryRows
      .map((category) => {
        const inCategory = components.filter(
          (component) => component.category === category.id,
        );
        const ordered = sortBySavedOrder(
          inCategory,
          draft.componentOrder,
          (component) => component.id,
        );
        const visible = componentKeywordText
          ? ordered.filter((component) =>
              component.name.toLowerCase().includes(componentKeywordText),
            )
          : ordered;
        return {
          id: category.id,
          title: category.title,
          hidden: category.hidden,
          items: visible.map((component) => ({
            id: component.id,
            title: component.name,
            hidden: (draft.hiddenComponents || []).includes(component.id),
            hint: category.hidden
              ? i18n.text("components.addBar.hiddenByCategory")
              : undefined,
          })),
        };
      })
      .filter((group) => group.items.length > 0);
  }, [
    categoryRows,
    componentKeywordText,
    components,
    draft,
    i18n,
  ]);

  const functionRows = useMemo(() => {
    if (!draft) return [];
    const ordered = sortBySavedOrder(funcs, draft.functionOrder, (func) => func.funcId);
    const visible = functionKeywordText
      ? ordered.filter((func) => {
          const name = String(func.funcName || "").toLowerCase();
          const desc = String(func.description || func.funcDesc || "").toLowerCase();
          return name.includes(functionKeywordText) || desc.includes(functionKeywordText);
        })
      : ordered;
    return visible.map((func) => ({
      id: func.funcId,
      title: func.funcName || func.funcId,
      hidden: (draft.hiddenFunctions || []).includes(func.funcId),
    }));
  }, [draft, funcs, functionKeywordText]);

  // 保存时把当前目录写回，并保留编辑器里看不到的旧 id - By AICode
  const handleSave = async () => {
    if (!draft) return;
    const values = await form.validateFields();
    const name = String(values.name || "").trim();
    const description = String(values.description || "").trim();
    const knownCategories = new Set(categoryIds);
    const knownComponents = new Set(componentIds);
    const knownFunctions = new Set(funcs.map((func) => func.funcId));
    setSaving(true);
    try {
      await onSubmit({
        name,
        description: description || null,
        categoryOrder: keepUnknownIds(
          draft.categoryOrder,
          knownCategories,
          item?.categoryOrder,
        ),
        hiddenCategories: keepUnknownIds(
          draft.hiddenCategories,
          knownCategories,
          item?.hiddenCategories,
        ),
        componentOrder: keepUnknownIds(
          draft.componentOrder,
          knownComponents,
          item?.componentOrder,
        ),
        hiddenComponents: keepUnknownIds(
          draft.hiddenComponents,
          knownComponents,
          item?.hiddenComponents,
        ),
        functionOrder: keepUnknownIds(
          draft.functionOrder,
          knownFunctions,
          item?.functionOrder,
        ),
        hiddenFunctions: keepUnknownIds(
          draft.hiddenFunctions,
          knownFunctions,
          item?.hiddenFunctions,
        ),
      });
    } catch {
      // 失败提示由配置列表页弹出，这里留下抽屉方便继续修改 - By AICode
    } finally {
      setSaving(false);
    }
  };

  const title = item
    ? i18n.text("components.addBar.edit")
    : i18n.text("components.addBar.add");

  return (
    <Drawer
      title={title}
      open={open}
      width={DRAWER_WIDTH}
      destroyOnHidden
      onClose={onCancel}
      footer={
        <div className={styles.footer}>
          <Button onClick={onCancel}>{i18n.text("common.cancel")}</Button>
          <Button type="primary" loading={saving} onClick={handleSave}>
            {i18n.text("common.save")}
          </Button>
        </div>
      }
    >
      <Form form={form} layout="vertical">
        <Form.Item
          label={i18n.text("components.addBar.field.name")}
          name="name"
          rules={[
            {
              required: true,
              whitespace: true,
              message: i18n.text("components.addBar.field.name.required"),
            },
          ]}
        >
          <Input
            placeholder={i18n.text("components.addBar.field.name.placeholder")}
          />
        </Form.Item>
        <Form.Item
          label={i18n.text("components.addBar.field.description")}
          name="description"
        >
          <Input
            placeholder={i18n.text(
              "components.addBar.field.description.placeholder",
            )}
          />
        </Form.Item>
      </Form>
      <Tabs
        items={[
          {
            key: "category",
            label: i18n.text("components.addBar.tab.category"),
            children: (
              <div className={styles.panel}>
                <div className={styles.tip}>
                  {i18n.text("components.addBar.tip.category")}
                </div>
                <SortableCheckList
                  items={categoryRows}
                  onReorder={(ids) => {
                    setDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            categoryOrder: applyVisibleOrder(prev.categoryOrder, ids),
                          }
                        : prev,
                    );
                  }}
                  onHiddenChange={(id, hidden) => {
                    setDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            hiddenCategories: toggleHiddenId(
                              prev.hiddenCategories,
                              id,
                              hidden,
                            ),
                          }
                        : prev,
                    );
                  }}
                />
              </div>
            ),
          },
          {
            key: "component",
            label: i18n.text("components.addBar.tab.component"),
            children: (
              <div className={styles.panel}>
                <div className={styles.tip}>
                  {i18n.text("components.addBar.tip.component")}
                </div>
                <Input
                  allowClear
                  className={styles.filter}
                  value={componentKeyword}
                  placeholder={i18n.text("components.addBar.filter.name")}
                  onChange={(event) => setComponentKeyword(event.target.value)}
                />
                {componentGroups.length === 0 ? (
                  <SortableCheckList items={[]} onReorder={() => undefined} onHiddenChange={() => undefined} />
                ) : (
                  componentGroups.map((group) => (
                    <div key={group.id} className={styles.group}>
                      <div className={styles.groupTitle}>
                        <span>{group.title}</span>
                        {group.hidden ? (
                          <span className={styles.groupHint}>
                            {i18n.text("components.addBar.hiddenByCategory")}
                          </span>
                        ) : null}
                      </div>
                      <SortableCheckList
                        items={group.items}
                        onReorder={(ids) => {
                          setDraft((prev) => {
                            if (!prev) return prev;
                            const inCategory = components
                              .filter((component) => component.category === group.id)
                              .map((component) => component.id);
                            const orderedIds = sortBySavedOrder(
                              inCategory.map((id) => ({ id, category: group.id })),
                              prev.componentOrder,
                              (entry) => entry.id,
                            ).map((entry) => entry.id);
                            const nextCategoryIds = applyVisibleOrder(orderedIds, ids);
                            return {
                              ...prev,
                              componentOrder: applyVisibleOrder(
                                prev.componentOrder,
                                nextCategoryIds,
                              ),
                            };
                          });
                        }}
                        onHiddenChange={(id, hidden) => {
                          setDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  hiddenComponents: toggleHiddenId(
                                    prev.hiddenComponents,
                                    id,
                                    hidden,
                                  ),
                                }
                              : prev,
                          );
                        }}
                      />
                    </div>
                  ))
                )}
              </div>
            ),
          },
          {
            key: "function",
            label: i18n.text("components.addBar.tab.function"),
            children: (
              <div className={styles.panel}>
                <div className={styles.tip}>
                  {i18n.text("components.addBar.tip.function")}
                </div>
                <Input
                  allowClear
                  className={styles.filter}
                  value={functionKeyword}
                  placeholder={i18n.text("components.addBar.filter.function")}
                  onChange={(event) => setFunctionKeyword(event.target.value)}
                />
                <Spin spinning={funcsLoading}>
                  <SortableCheckList
                    items={functionRows}
                    emptyText={i18n.text("components.addBar.empty.function")}
                    onReorder={(ids) => {
                      setDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              functionOrder: applyVisibleOrder(prev.functionOrder, ids),
                            }
                          : prev,
                      );
                    }}
                    onHiddenChange={(id, hidden) => {
                      setDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              hiddenFunctions: toggleHiddenId(
                                prev.hiddenFunctions,
                                id,
                                hidden,
                              ),
                            }
                          : prev,
                      );
                    }}
                  />
                </Spin>
              </div>
            ),
          },
        ]}
      />
    </Drawer>
  );
};

export default AddBarLayoutDrawer;
