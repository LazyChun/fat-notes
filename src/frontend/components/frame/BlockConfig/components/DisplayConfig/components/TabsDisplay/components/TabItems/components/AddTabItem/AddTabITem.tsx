import React from "react";
import { Button } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { DisplayHighLight } from "../../../../../Common";

interface AddTabItemProps {
  onAdd: () => void;
}

const AddTabItem = (props: AddTabItemProps) => {
  const i18n = useI18n();
  const { onAdd } = props;
  return (
    <Button
      type={"primary"}
      size={"small"}
      style={{ marginTop: 4 }}
      onClick={() => onAdd()}
      icon={<PlusOutlined />}
    >
      <DisplayHighLight>
        {i18n.text("block.tabs.display.tabItems.add")}
      </DisplayHighLight>
    </Button>
  );
};

export default AddTabItem;
