import React from "react";
import { RightMenu } from "components";
import { useI18n } from "hooks";
import { message } from "antd";
import type { CustomSkillItem } from "../CreateSkillButton/CreateSkillButton";

interface SkillCatalogItemMenuProps {
  item: CustomSkillItem;
  onEdit: (item: CustomSkillItem) => void;
  onDeleted: (skillId: string) => void;
  children: React.ReactNode;
}

const SkillCatalogItemMenu: React.FC<SkillCatalogItemMenuProps> = (props) => {
  const { item, onEdit, onDeleted, children } = props;
  const i18n = useI18n();

  const handleDelete = async () => {
    const ok = await $.confirm(
      i18n.text("common.delete"),
      i18n.text("extensions.catalog.customSkills.delete.confirm", {
        name: item.name,
      }),
    );
    if (!ok) return;
    const resp = await $.post("app/extension/deleteSkill", { id: item.id });
    if (!resp.isOk) {
      message.error(resp.message || "error");
      return;
    }
    message.success(
      i18n.text("extensions.catalog.customSkills.delete.success"),
    );
    onDeleted(item.id);
  };

  return (
    <RightMenu
      items={[
        {
          id: "editSkill",
          title: i18n.text("common.edit"),
          bottomLine: true,
          onClick: () => onEdit(item),
        },
        {
          id: "deleteSkill",
          title: i18n.text("common.delete"),
          onClick: handleDelete,
        },
      ]}
    >
      <div style={{ width: "100%" }}>{children}</div>
    </RightMenu>
  );
};

export default SkillCatalogItemMenu;
