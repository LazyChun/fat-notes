import React, { useContext, useEffect } from "react";
import styles from "./FuncInput.less";
import classNames from "classnames";
import { FatForm } from "components";
import { InputNumber, Input } from "antd";
import { QueryContext } from "@/components/frame/Query/components/query";
import { isNil } from "lodash";
import { Else, If, Then } from "react-if";
import { useI18n } from "hooks";
interface FuncInputProps {
  funcItem: Block.DataFunction;
  title: string;
  defaultValue?: string;
  inputType?: "number" | "string";
}

const FuncInput = (props: FuncInputProps) => {
  const { title, funcItem, defaultValue, inputType = "number" } = props;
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
              value: String(v),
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
  }, [defaultValue, funcItem]);
  return (
    <FatForm.Item label={title} style={{ marginBottom: 0 }}>
      <div style={{ display: "flex" }}>
        <If condition={inputType === "number"}>
          <Then>
            <InputNumber
              onChange={(v) => handleChangeValue(v)}
              value={funcItem.value}
              size={"small"}
              controls={false}
              className={classNames(styles.input)}
              placeholder={i18n.text("common.input.placeholder")}
            />
          </Then>
          <Else>
            <Input
              size={"small"}
              value={funcItem.value}
              onChange={(e) => handleChangeValue(e.target.value)}
              className={classNames(styles.input)}
              placeholder={i18n.text("common.input.placeholder")}
            />
          </Else>
        </If>
      </div>
    </FatForm.Item>
  );
};
export default FuncInput;
