import React, { useMemo, useState } from "react";
import styles from "./VarParam.less";
import { EasyVarInput, IconButton } from "components";
import { Input } from "antd";
import { useI18n } from "hooks";
import { MinusOutlined } from "@ant-design/icons";
import { When } from "react-if";

interface VarParamProps {
  reqParam: LogicFlow.HttpReqParam;
  vars: LogicFlow.VarItem[];
  onChange?: (id: string, field: string, value: string) => void;
  onDelete?: (id: string) => void;
  deletable?: boolean;
}

// 名称校验正则：只能包含字母、数字、中横线或下划线，并且以字母或下划线开头
const NAME_REGEX = /^[a-zA-Z_][a-zA-Z0-9_-]*$/;

const VarParam = (props: VarParamProps) => {
  const { reqParam, vars, onChange, onDelete, deletable = true } = props;
  const i18n = useI18n();
  const [touched, setTouched] = useState(false);

  // 校验名称格式
  const isNameValid = useMemo(() => {
    if (!reqParam.name) return true; // 空值不显示错误
    return NAME_REGEX.test(reqParam.name);
  }, [reqParam.name]);

  const showError = touched && reqParam.name && !isNameValid;

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTouched(true);
    onChange?.(reqParam.id, "name", e.target.value);
  };

  const handleValueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange?.(reqParam.id, "value", e.target.value);
  };

  return (
    <div className={styles.container}>
      <div className={styles.nameWrap}>
        <Input
          value={reqParam.name}
          onChange={handleNameChange}
          status={showError ? "error" : undefined}
          placeholder={i18n.text(
            "block.flow.node.config.reqParam.name.placeholder"
          )}
          size="small"
          style={{ width: 140 }}
        />
        {showError && (
          <div className={styles.errorMsg}>
            {i18n.text("block.flow.node.config.reqParam.name.valid")}
          </div>
        )}
      </div>
      <EasyVarInput
        vars={vars}
        size="small"
        prefix={<span style={{ color: "gray" }}>str.</span>}
        value={reqParam.value}
        onChange={handleValueChange}
        placeholder={i18n.text(
          "block.flow.node.config.reqParam.value.placeholder"
        )}
      />
      <When condition={deletable}>
        <div style={{ width: 24 }}>
          <IconButton
            size={24}
            type={"icon"}
            onClick={() => onDelete?.(reqParam.id)}
          >
            <MinusOutlined />
          </IconButton>
        </div>
      </When>
    </div>
  );
};

export default VarParam;
