import React, { useMemo } from "react";
import styles from "./MenuContent.less";
import classNames from "classnames";
import { useI18n } from "hooks";
import { PlusOutlined, DeleteOutlined } from "@ant-design/icons";
import { Modal, Input, Select, InputNumber } from "antd";
import { FatForm, I18nTextSelector } from "components";
import { useSafeState } from "ahooks";
import { minBy } from "lodash";

type RenderRow =
  | { key: string; type: "divider"; level: number }
  | { key: string; type: "title"; level: number; label: string }
  | {
      key: string;
      type: "item";
      level: number;
      label: string;
      description?: string;
      action?: string;
      showAddIcon?: boolean;
      showDeleteIcon?: boolean;
      parent?: FrameState.MenuItem;
      sortingWeight?: number;
    };

const normalizeItems = (
  items: FrameState.MenuItem[] | undefined,
  i18n: ReturnType<typeof useI18n>,
  level: number,
  customItemSet?: ReadonlySet<FrameState.MenuItem>,
): RenderRow[] => {
  const rows: RenderRow[] = [];
  const sortedItems = [...(items || [])].sort(
    (a, b) => (b.sortingWeight || 0) - (a.sortingWeight || 0),
  );
  for (const [index, item] of sortedItems.entries()) {
    if (item.type === "divider") {
      rows.push({ key: `divider_${level}_${index}`, type: "divider", level });
      continue;
    }

    if (customItemSet?.has(item)) {
      if (
        item.type === "item" ||
        item.type === "submenu" ||
        item.type === "group"
      ) {
        rows.push({
          key: `item_${level}_${index}_${item.name || ""}`,
          type: "item",
          level,
          label: item.name ? i18n.text(item.name) : "",
          description: item.description,
          action: item.action,
          showAddIcon: true,
          showDeleteIcon: true,
          parent: item,
          sortingWeight: item.sortingWeight,
        });
      }
    } else {
      if (
        item.type === "item" ||
        item.type === "submenu" ||
        item.type === "group"
      ) {
        rows.push({
          key: `item_${level}_${index}_${item.name || ""}`,
          type: "item",
          level,
          label: item.name ? i18n.text(item.name) : "",
          description: item.description,
          action: item.action,
          sortingWeight: item.sortingWeight,
        });
      }
    }

    if (item.type === "item") {
      if (item.items && item.items.length > 0) {
        rows.push(
          ...normalizeItems(item.items, i18n, level + 1, customItemSet),
        );
      }
      continue;
    }

    const titleLabel = item.name ? i18n.text(item.name) : "";
    if (titleLabel) {
      rows.push({
        key: `title_${level}_${index}_${item.name || ""}`,
        type: "title",
        level,
        label: titleLabel,
      });
    }

    rows.push(...normalizeItems(item.items, i18n, level + 1, customItemSet));
  }
  return rows;
};

interface MenuContentProps {
  menu?: FrameState.Menu;
  onDoAction: (actionId: string) => void;
  onAddSubmenu?: (
    parent: FrameState.MenuItem | null,
    item: FrameState.MenuItem,
  ) => void;
  onDeleteSubmenu?: (item: FrameState.MenuItem) => void;
  customItemSet?: ReadonlySet<FrameState.MenuItem>;
}

const MenuContent = (props: MenuContentProps) => {
  const { menu, onDoAction, onAddSubmenu, onDeleteSubmenu, customItemSet } =
    props;
  const i18n = useI18n();
  const [open, setOpen] = useSafeState(false);
  const [addType, setAddType] = useSafeState<
    "item" | "divider" | "group" | "submenu"
  >("item");
  const [parentRef, setParentRef] = useSafeState<FrameState.MenuItem | null>(
    null,
  );
  const [form] = FatForm.useForm();

  const rows = useMemo(() => {
    return normalizeItems(menu?.items, i18n, 0, customItemSet);
  }, [customItemSet, i18n, menu?.items]);

  const getDefaultSortingWeight = (parent: FrameState.MenuItem | null) => {
    const items = parent ? parent.items || [] : menu?.items || [];
    if (parent && items.length === 0) return 100;
    const min = minBy(items, (it) => it.sortingWeight || 0)?.sortingWeight || 0;
    return min - 1;
  };

  const handleOpen = (parent: FrameState.MenuItem | null) => {
    if (!menu) return;
    if (!onAddSubmenu) return;
    setOpen(true);
    setAddType("item");
    setParentRef(parent);
    form.setFieldsValue({
      type: "item",
      name: "",
      description: "",
      sortingWeight: getDefaultSortingWeight(parent),
    });
  };

  const handleClose = () => {
    setOpen(false);
    form.resetFields();
    setParentRef(null);
  };

  return (
    <div className={styles.container}>
      {rows.map((row) => {
        if (row.type === "divider") {
          return <div key={row.key} className={styles.divider} />;
        }
        if (row.type === "title") {
          return (
            <div
              key={row.key}
              className={styles.title}
              style={{ paddingLeft: row.level * 12 }}
            >
              {row.label}
            </div>
          );
        }

        const clickable = !!row.action;
        return (
          <div
            key={row.key}
            className={classNames(styles.row, {
              [styles.rowDisabled]: !clickable,
            })}
            style={{ paddingLeft: 8 + row.level * 12 }}
            onClick={(e) => {
              if (!row.action) return;
              onDoAction(row.action);
            }}
          >
            <div className={styles.label}>
              {row.label}
              {row.sortingWeight !== undefined ? (
                <span
                  className={styles.sortingWeight}
                  title={i18n.text("block.menuBar.addSubmenu.sortingWeight")}
                >
                  ({row.sortingWeight})
                </span>
              ) : null}
            </div>
            {row.description ? (
              <div className={styles.desc}>{row.description}</div>
            ) : null}
            {row.showAddIcon && row.parent ? (
              <div
                className={styles.addIcon}
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpen(row.parent || null);
                }}
              >
                <PlusOutlined />
              </div>
            ) : null}
            {row.showDeleteIcon && row.parent && onDeleteSubmenu ? (
              <div
                className={classNames(styles.addIcon, styles.deleteIcon)}
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteSubmenu(row.parent!);
                }}
              >
                <DeleteOutlined />
              </div>
            ) : null}
          </div>
        );
      })}
      {menu && onAddSubmenu ? (
        <div
          className={classNames(styles.row, styles.addRow)}
          onClick={() => handleOpen(null)}
        >
          <div className={styles.label}>
            {i18n.text("block.menuBar.addSubmenu")}
          </div>
          <div className={styles.desc}>
            <PlusOutlined />
          </div>
        </div>
      ) : null}

      <Modal
        open={open}
        title={i18n.text("block.menuBar.addSubmenu.title")}
        onOk={() => form.submit()}
        onCancel={handleClose}
      >
        <FatForm
          form={form}
          style={{ marginTop: 24 }}
          onFinish={(value: {
            type: "item" | "divider" | "group" | "submenu";
            name?: string;
            description?: string;
            sortingWeight: number;
          }) => {
            const type = value?.type || addType;
            const sortingWeight = Number(value?.sortingWeight);
            if (type === "divider") {
              onAddSubmenu?.(parentRef, { type, sortingWeight });
              handleClose();
              return;
            }
            const name = String(value?.name || "").trim();
            if (!name) return;
            const description = String(value?.description || "").trim();
            const next: FrameState.MenuItem =
              type === "item"
                ? {
                    type,
                    name,
                    sortingWeight,
                    ...(description ? { description } : {}),
                  }
                : {
                    type,
                    name,
                    sortingWeight,
                    items: [],
                  };
            onAddSubmenu?.(parentRef, next);
            handleClose();
          }}
        >
          <FatForm.Item
            colon={false}
            name={"type"}
            required
            rules={[
              {
                required: true,
                message: i18n.text("block.menuBar.addSubmenu.type.required"),
              },
            ]}
            label={i18n.text("block.menuBar.addSubmenu.type")}
          >
            <Select
              options={[
                {
                  label: i18n.text("block.menuBar.addSubmenu.type.item"),
                  value: "item",
                },
                {
                  label: i18n.text("block.menuBar.addSubmenu.type.divider"),
                  value: "divider",
                },
                {
                  label: i18n.text("block.menuBar.addSubmenu.type.submenu"),
                  value: "submenu",
                },
                {
                  label: i18n.text("block.menuBar.addSubmenu.type.group"),
                  value: "group",
                },
              ]}
              onChange={(v) => {
                setAddType(v);
                form.setFieldsValue({
                  type: v,
                  sortingWeight: form.getFieldValue("sortingWeight"),
                });
              }}
            />
          </FatForm.Item>

          <FatForm.Item
            colon={false}
            name={"sortingWeight"}
            required
            rules={[
              {
                required: true,
                message: i18n.text(
                  "block.menuBar.addSubmenu.sortingWeight.required",
                ),
              },
            ]}
            label={i18n.text("block.menuBar.addSubmenu.sortingWeight")}
          >
            <InputNumber
              style={{ width: "100%" }}
              placeholder={i18n.text(
                "block.menuBar.addSubmenu.sortingWeight.placeholder",
              )}
            />
          </FatForm.Item>

          {addType === "divider" ? null : (
            <FatForm.Item
              colon={false}
              name={"name"}
              required
              rules={[
                {
                  required: true,
                  message: i18n.text("block.menuBar.addSubmenu.name.required"),
                },
              ]}
              label={i18n.text("block.menuBar.addSubmenu.name")}
            >
              <I18nTextSelector
                placeholderTextId={"block.menuBar.addSubmenu.name.placeholder"}
              />
            </FatForm.Item>
          )}

          {addType === "item" ? (
            <FatForm.Item
              colon={false}
              name={"description"}
              label={i18n.text("block.menuBar.addSubmenu.description")}
            >
              <Input
                placeholder={i18n.text(
                  "block.menuBar.addSubmenu.description.placeholder",
                )}
              />
            </FatForm.Item>
          ) : null}
        </FatForm>
      </Modal>
    </div>
  );
};

export default MenuContent;
