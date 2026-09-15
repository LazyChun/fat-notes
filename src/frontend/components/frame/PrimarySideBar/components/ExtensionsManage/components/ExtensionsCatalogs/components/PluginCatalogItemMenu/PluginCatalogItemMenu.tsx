import React from "react";
import { RightMenu } from "components";
import { useI18n } from "hooks";
import { message } from "antd";
import type { CustomPluginItem } from "../CreatePluginButton/CreatePluginButton";

interface PluginCatalogItemMenuProps {
  item: CustomPluginItem;
  onDeleted: (pluginId: string) => void;
  children: React.ReactNode;
}

const PluginCatalogItemMenu: React.FC<PluginCatalogItemMenuProps> = (props) => {
  const { item, onDeleted, children } = props;
  const i18n = useI18n();

  const handleDelete = async () => {
    const ok = await $.confirm(
      i18n.text("extensions.catalog.customPlugins.delete.title"),
      i18n.text("extensions.catalog.customPlugins.delete.confirm", {
        name: item.name,
      }),
      {
        okText: i18n.text("common.ok"),
        cancelText: i18n.text("common.cancel"),
      },
    );
    if (!ok) return;
    const resp = await $.post("app/extension/deletePlugin", { id: item.id });
    if (!resp.isOk) {
      message.error(resp.message || "error");
      return;
    }
    message.success(
      i18n.text("extensions.catalog.customPlugins.delete.success"),
    );
    onDeleted(item.id);
  };

  return (
    <RightMenu
      items={[
        {
          id: "deletePlugin",
          title: i18n.text("common.delete"),
          onClick: handleDelete,
        },
      ]}
    >
      <div style={{ width: "100%" }}>{children}</div>
    </RightMenu>
  );
};

export default PluginCatalogItemMenu;
