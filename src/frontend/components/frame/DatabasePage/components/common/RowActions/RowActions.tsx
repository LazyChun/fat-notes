import React from "react";
import classNames from "classnames";
import styles from "./RowActions.less";
import { PlusCircleOutlined, MinusCircleOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";

interface RowActionsProps {
  onRemove?: () => void;
  onAdd?: () => void;
}

const RowActions = (props: RowActionsProps) => {
  const { onAdd, onRemove } = props;
  // 国际化
  const i18n = useI18n();
  // 删除方法
  const handleRemove = async () => {
    const confirmed = await $.confirm(
      i18n.text("db.row.delete"),
      i18n.text("db.row.delete.confirm")
    );
    if (confirmed) {
      onRemove?.();
    }
  };
  return (
    <div className={classNames(styles.container, "dbS_rowActions")}>
      <div onClick={() => handleRemove()} className={styles.icon}>
        <MinusCircleOutlined />
      </div>
      <div onClick={() => onAdd()} className={styles.icon}>
        <PlusCircleOutlined />
      </div>
    </div>
  );
};

export default RowActions;
