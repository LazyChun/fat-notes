import React, { ReactNode, useEffect } from "react";
import { Switch } from "antd";
import { useSafeState } from "ahooks";
import { isNumber } from "lodash";
import { If, Else, Then } from "react-if";
import classNames from "classnames";
import styles from "./DbBooleanValue.less";
import { useI18n } from "hooks";

interface DbBooleanValueProps {
  col: Db.DbColumn;
  value: string | number;
  record: Db.DbRow;
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
  inEdit: boolean;
  onUpdateValue: (value: number | null) => void;
  onEndEdit: () => void;
  deleteIcon: ReactNode;
}

// bool值
const DbBooleanValue = (props: DbBooleanValueProps) => {
  const { inEdit, value, onUpdateValue, onEndEdit, deleteIcon } = props;
  const i18n = useI18n();
  useEffect(() => {
    if (inEdit) {
      onUpdateValue(0);
    }
  }, [inEdit]);
  return (
    <div className={classNames(styles.container)}>
      <If condition={isNumber(value)}>
        <Then>
          <div className={classNames(styles.wrapper)}>
            <Switch
              size={"small"}
              style={{ width: 36 }}
              unCheckedChildren={<div className={styles.text}>{0}</div>}
              checkedChildren={<div className={styles.text}>{1}</div>}
              checked={value == 1}
              onChange={(checked) => onUpdateValue(Number(checked))}
            />
            <span className={classNames(styles.delete)}>{deleteIcon}</span>
          </div>
        </Then>
      </If>
    </div>
  );
};

export default DbBooleanValue;
