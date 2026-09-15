import React from "react";
import { Button } from "antd";
import { useI18n } from "hooks";
import { PlusOutlined } from "@ant-design/icons";

interface LoopCustomAddProps {
  onAdd: () => void;
}

const LoopCustomAdd = (props: LoopCustomAddProps) => {
  const { onAdd } = props;
  const i18n = useI18n();
  return (
    <Button
      size={"small"}
      type="primary"
      icon={<PlusOutlined />}
      onClick={onAdd}
    >
      {i18n.text("block.flow.node.loop.loopType.customList.add")}
    </Button>
  );
};

export default LoopCustomAdd;
