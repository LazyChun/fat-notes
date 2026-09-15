import React from "react";
import styles from "./CustomAuth.less";
import { EasyVarInput } from "components";
import { useI18n } from "hooks";
import { Select } from "antd";

const ADD_TO_OPTIONS = [
  { label: "Header", value: "header" },
  { label: "Query", value: "query" },
];

interface CustomAuthProps {
  vars: LogicFlow.VarItem[];
  authKey?: string;
  authValue?: string;
  addTo?: string;
  onKeyChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onValueChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onAddToChange?: (value: string) => void;
}

const CustomAuth = (props: CustomAuthProps) => {
  const {
    vars,
    authKey,
    authValue,
    addTo,
    onKeyChange,
    onValueChange,
    onAddToChange,
  } = props;
  const i18n = useI18n();
  return (
    <div className={styles.container}>
      <div className={styles.item}>
        <div className={styles.title}>Key</div>
        <EasyVarInput
          vars={vars}
          size="small"
          value={authKey}
          onChange={onKeyChange}
          placeholder={i18n.text(
            "block.flow.node.config.reqParam.value.placeholder"
          )}
        />
      </div>
      <div className={styles.item}>
        <div className={styles.title}>Value</div>
        <EasyVarInput
          vars={vars}
          size="small"
          value={authValue}
          onChange={onValueChange}
          placeholder={i18n.text(
            "block.flow.node.config.reqParam.value.placeholder"
          )}
        />
      </div>
      <div className={styles.item}>
        <div className={styles.title}>Add To</div>
        <Select
          size="small"
          value={addTo ?? "header"}
          onChange={onAddToChange}
          options={ADD_TO_OPTIONS}
          style={{ width: "100%" }}
        />
      </div>
    </div>
  );
};

export default CustomAuth;
