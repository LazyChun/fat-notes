import React, { ReactNode, useContext, useEffect } from "react";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { Switch, Case, Default } from "react-if";
import { Input, InputNumber, Select } from "antd";
import classNames from "classnames";
import styles from "./OtherValueInput.less";
import { get, isNil } from "lodash";
import { QueryContext } from "@/components/frame/Query/components/query";

interface Option {
  label: ReactNode;
  value: string | number;
}

interface OtherValueInputProps {
  title: string;
  funcItem: Block.DataFunction;
  inputType?: "number" | "string" | "select";
  options?: Option[];
  defaultValue?: string;
  valueKey: string;
  unit?: string;
}

// 其他值输入框
const OtherValueInput = (props: OtherValueInputProps) => {
  const {
    title,
    funcItem,
    inputType = "number",
    defaultValue,
    valueKey,
    unit,
    options,
  } = props;
  const i18n = useI18n();
  const { query, updateQuery } = useContext(QueryContext);
  const handleChangeValue = (v: string) => {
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
    if (funcItem && isNil(funcItem.otherValues) && defaultValue) {
      handleChangeValue(defaultValue);
    }
  }, [defaultValue, funcItem]);
  const value = get(funcItem.otherValues, valueKey);
  return (
    <FatForm.Item label={title} style={{ marginBottom: 0 }}>
      <Switch>
        <Case condition={inputType === "number"}>
          <InputNumber
            onChange={(v) => handleChangeValue(v)}
            value={value}
            size={"small"}
            controls={false}
            className={classNames(styles.input)}
            placeholder={i18n.text("common.input.placeholder")}
            suffix={unit}
          />
        </Case>
        <Case condition={inputType === "select"}>
          <Select
            options={options}
            value={value}
            className={classNames(styles.input)}
            onSelect={(v) => handleChangeValue(v)}
            placeholder={i18n.text("common.input.placeholder")}
            size={"small"}
          />
        </Case>
        <Default>
          <Input
            size={"small"}
            value={value}
            className={classNames(styles.input)}
            placeholder={i18n.text("common.input.placeholder")}
            suffix={unit}
          />
        </Default>
      </Switch>
    </FatForm.Item>
  );
};

export default OtherValueInput;
