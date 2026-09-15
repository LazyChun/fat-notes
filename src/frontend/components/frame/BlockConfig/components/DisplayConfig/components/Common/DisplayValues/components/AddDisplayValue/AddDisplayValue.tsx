import React from "react";
import styles from "./AddDisplayValue.less";
import { Button } from "antd";
import DisplayHighLight from "../../../DisplayHighLight/DisplayHightLight";
import { PlusCircleOutlined } from "@ant-design/icons";

interface AddDisplayValueProps {
  text: string;
  onAdd: () => void;
}

const AddDisplayValue = (props: AddDisplayValueProps) => {
  const { text, onAdd } = props;
  return (
    <div className={styles.container}>
      <Button
        type={"link"}
        style={{ width: 140 }}
        onClick={() => onAdd()}
        icon={<PlusCircleOutlined />}
      >
        <DisplayHighLight>{text}</DisplayHighLight>
      </Button>
    </div>
  );
};

export default AddDisplayValue;
