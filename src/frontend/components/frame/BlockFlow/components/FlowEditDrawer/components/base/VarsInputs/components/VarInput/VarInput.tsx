import React from "react";
import styles from "./VarInput.less";
import { VarName, VarValue } from "../../../";
import { useI18n } from "hooks";
import { When } from "react-if";
import { Icon } from "components";
import { IconType } from "enums";
import { flow } from "utils";
import { Checkbox } from "antd";

interface VarInputProps {
  inParam: LogicFlow.InParam;
  onDelete: (paramId: string) => void;
  showTitle?: boolean;
  varDeletable?: boolean;
  // 更新入参
  onUpdateParam: (newParam: LogicFlow.Param) => void;
  dataTypeEditable?: boolean;
  // 数据类型限制
  dataTypesRequired?: string[];
  preNodes: LogicFlow.Node[];
  // 只展示变量值
  onlyShowValue?: boolean;
  // 是否显示必填
  showRequired?: boolean;
  // 是否时默认值
  isDefaultValue?: boolean;
  // 名称是否可编辑
  nameEditable?: boolean;
}

const VarInput = (props: VarInputProps) => {
  const {
    showTitle,
    inParam,
    onDelete,
    varDeletable,
    onUpdateParam,
    dataTypeEditable,
    dataTypesRequired,
    onlyShowValue,
    preNodes,
    showRequired,
    isDefaultValue,
    nameEditable,
  } = props;
  const i18n = useI18n();
  // 更新入参名称
  const handleUpdateName = (name: string) => {
    const newInParam = { ...inParam, name };
    onUpdateParam(newInParam);
  };
  // 更新入参数据类型
  const handleUpdateDataType = (dataType: string) => {
    const newInParam: LogicFlow.Param = {
      ...inParam,
      dataType,
      // 切换类型时清空原始值
      value: undefined,
    };
    onUpdateParam(newInParam);
  };
  // 更新入参值
  const handleUpdateValue = (value: string) => {
    const newInParam = { ...inParam, value };
    onUpdateParam(newInParam);
  };
  // 选择变量引用
  const handleSelectVarRef = (varRef: LogicFlow.VarRef) => {
    const newInParam: LogicFlow.Param = {
      ...inParam,
      value: flow.VAR_PARAM_FLAG,
      varRef,
    };
    onUpdateParam(newInParam);
  };
  // 清空值
  const handleClearValue = () => {
    const newInParam: LogicFlow.Param = {
      ...inParam,
      value: undefined,
      varRef: undefined,
    };
    onUpdateParam(newInParam);
  };
  // 更新必填状态
  const handleUpdateRequired = (required: boolean) => {
    const newInParam = { ...inParam, required };
    onUpdateParam(newInParam);
  };
  return (
    <div className={styles.container}>
      <When condition={!onlyShowValue}>
        <div className={styles.varColName}>
          <When condition={showTitle}>
            <div className={styles.varText}>
              {i18n.text("block.flow.node.config.varName")}
            </div>
          </When>
          <VarName
            paramId={inParam.id}
            name={inParam.name}
            nameEditable={nameEditable}
            onUpdateName={handleUpdateName}
          />
        </div>
      </When>
      <div className={styles.varColValue}>
        <When condition={showTitle}>
          <div className={styles.varText}>
            {isDefaultValue
              ? i18n.text("block.flow.node.config.varType")
              : i18n.text("block.flow.node.config.varValue")}
          </div>
        </When>
        <VarValue
          paramId={inParam.id}
          value={inParam.value}
          dataTypeEditable={dataTypeEditable}
          dataType={inParam.dataType}
          preNodes={preNodes}
          varRef={inParam.varRef}
          isDefaultValue={isDefaultValue}
          dataTypesRequired={dataTypesRequired}
          onUpdateValue={handleUpdateValue}
          onUpdateDataType={handleUpdateDataType}
          onSelectVar={handleSelectVarRef}
          onClearValue={handleClearValue}
        />
      </div>
      <When condition={showRequired}>
        <div className={styles.varColRequired}>
          <When condition={showTitle}>
            <div className={styles.varText}>
              {i18n.text("block.flow.node.config.varRequired")}
            </div>
          </When>
          <div className={styles.varRequired}>
            <Checkbox
              checked={inParam?.required}
              onChange={(e) => handleUpdateRequired(e.target.checked)}
            />
          </div>
        </div>
      </When>
      <When condition={varDeletable}>
        <div className={styles.varColDel}>
          <When condition={showTitle}>
            <div className={styles.varText}></div>
          </When>
          <div className={styles.varDel}>
            <Icon
              button
              size={16}
              onClick={() => onDelete?.(inParam.id)}
              type={IconType.REMOVE}
            />
          </div>
        </div>
      </When>
    </div>
  );
};

export default VarInput;
