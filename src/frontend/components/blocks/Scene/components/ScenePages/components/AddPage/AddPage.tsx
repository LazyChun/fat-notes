import React from "react";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";

interface AddPageProps {
  onAdd: () => void;
}

// 新增场景页面按钮
const AddPage = (props: AddPageProps) => {
  const i18n = useI18n();
  const { onAdd } = props;
  return (
    <Tip text={i18n.text("block.scene.pages.add")}>
      <Icon size={16} button type={IconType.ADD} onClick={() => onAdd()} />
    </Tip>
  );
};

export default AddPage;
