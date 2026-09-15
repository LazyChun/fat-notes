import React, { useContext, useEffect } from "react";
import { FatForm, Tip } from "components";
import { Switch, Space } from "antd";
import { InfoCircleOutlined } from "@ant-design/icons";
import { get, isNil } from "lodash";
import { QueryContext } from "@/components/frame/Query/components/query";
import { When } from "react-if";

interface FuncSwitchProps {
  title: string;
  funcItem: Block.DataFunction;
  defaultValue?: boolean;
  valueKey: string;
  hintText?: string;
}

const FuncSwitch = (props: FuncSwitchProps) => {
  const { title, funcItem, defaultValue, valueKey, hintText } = props;
  const value = get(funcItem.otherValues, valueKey);
  const { query, updateQuery } = useContext(QueryContext);
  const handleChangeValue = (v: boolean) => {
    updateQuery({
      ...query,
      dataConfig: {
        ...query.dataConfig,
        funcs: query.dataConfig?.funcs?.map((f) => {
          if (f.id === funcItem.id) {
            return {
              ...f,
              otherValues: { ...f?.otherValues, [valueKey]: v },
            };
          }
          return f;
        }),
      },
    });
  };
  useEffect(() => {
    if (funcItem && isNil(funcItem.value) && defaultValue) {
      handleChangeValue(defaultValue);
    }
  }, [defaultValue, !!funcItem]);
  return (
    <FatForm.Item
      style={{ marginBottom: 0 }}
      label={
        <Space>
          {title}
          <When condition={hintText}>
            <Tip text={hintText}>{<InfoCircleOutlined />}</Tip>
          </When>
        </Space>
      }
    >
      <Switch
        checked={!!value}
        size={"small"}
        onChange={(e) => handleChangeValue(e)}
      />
    </FatForm.Item>
  );
};

export default FuncSwitch;
