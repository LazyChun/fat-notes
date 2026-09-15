import React from "react";
import styles from "./BearerToken.less";
import { EasyVarInput } from "components";
import { useI18n } from "hooks";
interface BearerTokenProps {
  vars: LogicFlow.VarItem[];
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

const BearerToken = (props: BearerTokenProps) => {
  const { vars, value, onChange } = props;
  const i18n = useI18n();
  return (
    <div className={styles.container}>
      <div className={styles.item}>
        <div className={styles.title}>Token</div>
        <EasyVarInput
          vars={vars}
          value={value}
          size="small"
          onChange={onChange}
          placeholder={i18n.text(
            "block.flow.node.config.reqParam.value.placeholder"
          )}
        />
      </div>
    </div>
  );
};

export default BearerToken;
