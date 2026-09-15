import React, { ReactNode, useEffect } from "react";
import { Input, Space } from "antd";
import { If, Else, Then } from "react-if";
import { EllipsisText } from "components";
import { useSafeState } from "ahooks";
import { isString } from "lodash";

interface DbTextValueProps {
  col: Db.DbColumn;
  value: string | number;
  record: Db.DbRow;
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
  inEdit: boolean;
  onEndEdit: () => void;
  deleteIcon: ReactNode;
  onUpdateValue: (value: string | null) => void;
}

const DbTextValue = (props: DbTextValueProps) => {
  const { inEdit, value, onUpdateValue, onEndEdit, deleteIcon } = props;
  const [v, setV] = useSafeState<string>();
  useEffect(() => {
    if (isString(value)) {
      setV(String(value));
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
      <If condition={inEdit}>
        <Then>
          <Space>
            <Input
              size={"small"}
              onBlur={() => handleUpdate()}
              onKeyDown={(k) => {
                if (k.code === "Enter") {
                  handleUpdate();
                }
              }}
              value={v}
              style={{ flex: 1 }}
              onChange={(e) => setV(e.target.value)}
            />
            {deleteIcon}
          </Space>
        </Then>
        <Else>
          <EllipsisText>{value}</EllipsisText>
        </Else>
      </If>
    </div>
  );
};

export default DbTextValue;
