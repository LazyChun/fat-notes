import React, { ReactNode, useEffect } from "react";
import { If, Else, Then } from "react-if";
import { EllipsisText } from "components";
import { DatePicker } from "antd";
import dayjs from "dayjs";
import styles from "./DbDateValue.less";
import classNames from "classnames";
import { useSafeState } from "ahooks";

interface DbDateValueProps {
  col: Db.DbColumn;
  value: string | number;
  record: Db.DbRow;
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
  inEdit: boolean;
  onUpdateValue: (value: string) => void;
  onEndEdit: () => void;
  deleteIcon: ReactNode;
}

const DbDateValue = (props: DbDateValueProps) => {
  const { inEdit, value, onUpdateValue, onEndEdit, deleteIcon } = props;

  const [open, setOpen] = useSafeState(false);
  useEffect(() => {
    if (inEdit) {
      setOpen(true);
    }
  }, [inEdit]);

  return (
    <div className={classNames(styles.container)}>
      <If condition={inEdit}>
        <Then>
          <div className={classNames(styles.wrapper)}>
            <DatePicker
              open={open}
              showHour={true}
              showMinute={true}
              value={value ? dayjs(value) : undefined}
              style={{ width: 164 }}
              onChange={(date, dateStr) => onUpdateValue(String(dateStr))}
              showSecond={true}
              showNow={true}
              size={"small"}
              showTime={true}
              onOpenChange={(open) => {
                setOpen(open);
                !open && onEndEdit();
              }}
            />
            <span className={classNames(styles.delete)}>{deleteIcon}</span>
          </div>
        </Then>
        <Else>
          <EllipsisText>{value}</EllipsisText>
        </Else>
      </If>
    </div>
  );
};

export default DbDateValue;
