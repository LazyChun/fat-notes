import React from "react";
import { RightMenu } from "components";
import { useI18n } from "hooks";
import { message } from "antd";
import type { CustomCollectionItem } from "../CreateCollectionButton/CreateCollectionButton";

interface CollectionCatalogItemMenuProps {
  item: CustomCollectionItem;
  onDeleted: (collectionId: string) => void;
  children: React.ReactNode;
}

const CollectionCatalogItemMenu: React.FC<CollectionCatalogItemMenuProps> = (
  props,
) => {
  const { item, onDeleted, children } = props;
  const i18n = useI18n();

  const handleDelete = async () => {
    const ok = await $.confirm(
      i18n.text("extensions.catalog.myCollections.delete.title"),
      i18n.text("extensions.catalog.myCollections.delete.confirm", {
        name: item.name,
      }),
      {
        okText: i18n.text("common.ok"),
        cancelText: i18n.text("common.cancel"),
      },
    );
    if (!ok) return;
    const resp = await $.post("app/extension/deleteCollection", { id: item.id });
    if (!resp.isOk) {
      message.error(resp.message || "error");
      return;
    }
    message.success(
      i18n.text("extensions.catalog.myCollections.delete.success"),
    );
    onDeleted(item.id);
  };

  return (
    <RightMenu
      items={[
        {
          id: "deleteCollection",
          title: i18n.text("common.delete"),
          onClick: handleDelete,
        },
      ]}
    >
      <div style={{ width: "100%" }}>{children}</div>
    </RightMenu>
  );
};

export default CollectionCatalogItemMenu;
