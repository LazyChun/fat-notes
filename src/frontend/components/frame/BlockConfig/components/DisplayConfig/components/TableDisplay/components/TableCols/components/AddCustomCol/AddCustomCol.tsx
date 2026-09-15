import React from "react";
import { Button } from "antd";
import { useI18n } from "hooks";
import { DisplayCollapse, DisplayHighLight } from "../../../../../Common";
import { PlusCircleOutlined } from "@ant-design/icons";

interface AddCustomColProps {
  onAddCol: () => void;
}

// 添加Table列
const AddCustomCol = (props: AddCustomColProps) => {
  const { onAddCol } = props;
  const i18n = useI18n();
  return (
    <Button
      onClick={() => onAddCol()}
      type={"primary"}
      icon={<PlusCircleOutlined />}
    >
      <DisplayHighLight>
        {i18n.text("block.table.display.col.add")}
      </DisplayHighLight>
    </Button>
  );
};

export default AddCustomCol;
