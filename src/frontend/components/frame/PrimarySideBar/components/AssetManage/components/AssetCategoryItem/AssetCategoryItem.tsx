import React from "react";
import styles from "./AssetCategoryItem.less";
import { Dropdown } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";

interface AssetCategoryItemProps {
  category: Asset.Category;
  onEdit: (cat: Asset.Category) => void;
  onDelete: (id: string) => void;
  onAddChild?: (id: string) => void;
}

const AssetCategoryItem = (props: AssetCategoryItemProps) => {
  const { category, onEdit, onDelete, onAddChild } = props;
  const i18n = useI18n();

  return (
    <Dropdown
      trigger={["contextMenu"]}
      menu={{
        items: [
          {
            key: "edit",
            label: i18n.text("common.edit"),
            onClick: () => onEdit(category),
          },
          {
            key: "delete",
            label: i18n.text("common.delete"),
            danger: true,
            onClick: () => onDelete(category.id),
          },
        ],
      }}
    >
      <div className={styles.treeNode}>
        <span className={styles.nodeTitle}>{category.name}</span>
        {onAddChild && (
          <div
            className={styles.actionIcon}
            onClick={(e) => {
              e.stopPropagation();
              onAddChild(category.id);
            }}
          >
            <PlusOutlined />
          </div>
        )}
      </div>
    </Dropdown>
  );
};

export default AssetCategoryItem;
