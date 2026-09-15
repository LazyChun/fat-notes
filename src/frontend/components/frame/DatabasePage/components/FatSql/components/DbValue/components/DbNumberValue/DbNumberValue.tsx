import React, { useEffect } from "react";
import { EllipsisText } from "components";
import { If, Then, Else } from "react-if";
import { InputNumber } from "antd";
import { useSafeState } from "ahooks";
import { isNumber } from "lodash";

interface DbNumberValueProps {
  col: Db.DbColumn;
  value: string | number;
  record: Db.DbRow;
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
  inEdit: boolean;
  onUpdateValue: (value: number | null) => void;
  onEndEdit: () => void;
}

const DbNumberValue = (props: DbNumberValueProps) => {
  const { value, col, inEdit, onUpdateValue, onEndEdit } = props;
  const [v, setV] = useSafeState<number>();
  useEffect(() => {
    if (isNumber(value)) {
      setV(Number(value));
    }
  }, [value]);
  // 更新
  const handleUpdate = () => {
    if (v !== value) {
      onUpdateValue(v);
    } else {
      onEndEdit();
    }
  };
  return (
    <div style={{ width: "100%" }}>
      <If condition={col.name == "ID" || !inEdit}>
        <Then>
          <EllipsisText>{value}</EllipsisText>
        </Then>
        <Else>
          <InputNumber
            onBlur={() => handleUpdate()}
            onKeyDown={(k) => {
              if (k.code === "Enter") {
                handleUpdate();
              }
            }}
            style={{ flex: 1, width: "100%" }}
            onChange={(value) => setV(value)}
            value={v}
            type="number"
            size={"small"}
          />
        </Else>
      </If>
    </div>
  );
};

export default DbNumberValue;
