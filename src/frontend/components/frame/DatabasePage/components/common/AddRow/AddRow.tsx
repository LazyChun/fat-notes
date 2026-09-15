import React from "react";
import classNames from "classnames";
import styles from "./AddRow.less";
import { Table, Button } from "antd";
import { useI18n } from "hooks";
import { PlusOutlined } from "@ant-design/icons";

interface AddRowProps {
  // 添加行
  onAdd: () => void;
}

// 添加行
const AddRow = (props: AddRowProps) => {
  const { onAdd } = props;
  const i18n = useI18n();
  return (
    <Table.Summary fixed>
      <Table.Summary.Row className={classNames(styles.container)}>
        <Table.Summary.Cell index={0} colSpan={12}>
          <Button
            size={"small"}
            onClick={() => onAdd()}
            icon={<PlusOutlined />}
            type={"link"}
          >
            {i18n.text("block.dbSource.addRow")}
          </Button>
        </Table.Summary.Cell>
      </Table.Summary.Row>
    </Table.Summary>
  );
};

export default AddRow;
