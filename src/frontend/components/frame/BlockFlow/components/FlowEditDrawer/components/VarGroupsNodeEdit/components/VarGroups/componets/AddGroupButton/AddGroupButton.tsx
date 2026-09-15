import React from "react";
import { Button } from "antd";
import { useI18n } from "hooks";
import { PlusOutlined } from "@ant-design/icons";

interface AddGroupButtonProps {
  onAdd: () => void;
}

const AddGroupButton = (props: AddGroupButtonProps) => {
  const { onAdd } = props;
  const i18n = useI18n();
  return (
    <Button icon={<PlusOutlined />} type={"primary"} onClick={onAdd}>
      {i18n.text("block.flow.node.config.varGroups.addButton")}
    </Button>
  );
};

export default AddGroupButton;
