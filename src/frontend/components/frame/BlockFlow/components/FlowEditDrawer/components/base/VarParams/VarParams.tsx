import React from "react";
import styles from "./VarParams.less";
import { VarParam } from "./components";
import { useI18n } from "hooks";
import { When } from "react-if";

interface VarParamsProps {
  vars: LogicFlow.VarItem[];
  reqParams: LogicFlow.HttpReqParam[];
  onChange?: (reqParams: LogicFlow.HttpReqParam[]) => void;
  deletable?: boolean;
}

// 变量参数
const VarParams = (props: VarParamsProps) => {
  const { vars, reqParams, onChange, deletable } = props;
  const i18n = useI18n();

  // 更新单个参数
  const handleChange = (id: string, field: string, value: string) => {
    const newReqParams = reqParams.map((param) => {
      if (param.id === id) {
        return { ...param, [field]: value };
      }
      return param;
    });
    onChange?.(newReqParams);
  };

  // 删除参数
  const handleDelete = (id: string) => {
    const newReqParams = reqParams.filter((param) => param.id !== id);
    onChange?.(newReqParams);
  };

  return (
    <div className={styles.container}>
      <When condition={reqParams.length > 0}>
        <div className={styles.header}>
          <div className={styles.nameTitle}>
            {i18n.text("block.flow.node.config.reqParam.name")}
          </div>
          <div className={styles.valueTitle}>
            {i18n.text("block.flow.node.config.reqParam.value")}
          </div>
        </div>
      </When>
      <div className={styles.list}>
        {reqParams.map((reqParam) => (
          <VarParam
            key={reqParam.id}
            reqParam={reqParam}
            vars={vars}
            deletable={deletable}
            onChange={handleChange}
            onDelete={handleDelete}
          />
        ))}
      </div>
    </div>
  );
};

export default VarParams;
