import React from "react";
import styles from "./ConditionOperation.less";
import { Select } from "antd";

interface ConditionOperationProps {
  value: string;
  onChange: (value: string) => void;
}

// 操作符选项
const OPERATION_OPTIONS = [
  { label: "=", value: "equal" },
  { label: "\u2260", value: "notEqual" },
  { label: ">", value: "greater" },
  { label: "<", value: "less" },
  { label: "\u2265", value: "greaterOrEqual" },
  { label: "\u2264", value: "lessOrEqual" },
  { label: "\u5305\u542b", value: "contain" },
  { label: "\u4e0d\u5305\u542b", value: "notContain" },
];

const ConditionOperation = (props: ConditionOperationProps) => {
  const { value, onChange } = props;

  return (
    <Select
      size="small"
      value={value}
      onChange={onChange}
      options={OPERATION_OPTIONS}
      className={styles.select}
      popupMatchSelectWidth={false}
    />
  );
};

export default ConditionOperation;
