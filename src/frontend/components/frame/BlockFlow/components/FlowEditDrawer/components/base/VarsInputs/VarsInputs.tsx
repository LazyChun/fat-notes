import React from "react";
import styles from "./VarsInputs.less";
import { FlowCollapse } from "../";
import { useI18n, useFlowNode } from "hooks";
import { InfoCircleOutlined } from "@ant-design/icons";
import { When, If, Else, Then } from "react-if";
import { Tip } from "components";
import { AddVar, VarInput } from "./components";
import { isEmpty } from "lodash";
import { basic } from "utils";

interface VarsIputsProps {
  title?: string;
  hint?: string;
  // 默认开启方式
  defaultExpand?: boolean;
  preNodes: LogicFlow.Node[];
  nodeInfo: LogicFlow.Node;
  // 是否可删除变量
  varDeletable?: boolean;
  // 是否可以添加变量
  varAddable?: boolean;
  // 名称是否可编辑
  nameEditable?: boolean;
  // 空提示
  emptyTxt?: string;
  dataTypeEditable?: boolean;
  // 数据类型限制
  dataTypesRequired?: string[];
  // 只展示变量值
  onlyShowValue?: boolean;
  // 是否展示标题
  showTitle?: boolean;
  // 是否显示必填
  showRequired?: boolean;
  // 是否时默认值
  isDefaultValue?: boolean;
}

const VarsInputs = (props: VarsIputsProps) => {
  const {
    hint,
    defaultExpand,
    preNodes,
    nodeInfo,
    varDeletable = true,
    varAddable = true,
    emptyTxt,
    dataTypeEditable,
    dataTypesRequired,
    onlyShowValue,
    showTitle = true,
    nameEditable = true,
    showRequired,
    isDefaultValue,
    title,
  } = props;
  const i18n = useI18n();
  const { onUpdateNode } = useFlowNode();
  // 删除输入变量
  const handleDelete = (id: string) => {
    const newInParams = nodeInfo.inParams.filter((item) => item.id !== id);
    onUpdateNode({ ...nodeInfo, inParams: newInParams });
  };
  // 新建输入变量
  const handleAdd = () => {
    // Set the dataType based on dataTypesRequired if specified
    let dataType = "string";
    if (dataTypesRequired && dataTypesRequired.length > 0) {
      dataType = dataTypesRequired[0]; // Use first type if multiple are specified
    }

    const newInParams = (nodeInfo.inParams || []).concat({
      id: basic.uuid(),
      dataType,
    });
    onUpdateNode({ ...nodeInfo, inParams: newInParams });
  };
  // 更新参数
  const handleUpdateInParam = (inParam: LogicFlow.Param) => {
    const newInParams = nodeInfo.inParams.map((item) => {
      if (item.id === inParam.id) {
        return inParam;
      }
      return item;
    });
    onUpdateNode({ ...nodeInfo, inParams: [...newInParams] });
  };
  return (
    <FlowCollapse
      defaultExpand={defaultExpand}
      title={
        <div style={{ fontSize: 14 }} className={styles.title}>
          {title || i18n.text("block.flow.node.config.input.title")}
          <When condition={hint}>
            <Tip text={hint}>
              <InfoCircleOutlined />
            </Tip>
          </When>
        </div>
      }
      clazzName={styles.container}
      suffix={
        <div className={styles.suffix}>
          <When condition={varAddable}>
            <AddVar onAdd={handleAdd} />
          </When>
        </div>
      }
    >
      <If condition={!isEmpty(nodeInfo.inParams)}>
        <Then>
          <div className={styles.content}>
            {nodeInfo.inParams.map((param, index) => {
              return (
                <VarInput
                  key={param.id}
                  showTitle={index === 0 && showTitle}
                  inParam={param}
                  preNodes={preNodes}
                  dataTypeEditable={dataTypeEditable}
                  dataTypesRequired={dataTypesRequired}
                  varDeletable={varDeletable}
                  onDelete={handleDelete}
                  onlyShowValue={onlyShowValue}
                  onUpdateParam={handleUpdateInParam}
                  showRequired={showRequired}
                  nameEditable={nameEditable}
                  isDefaultValue={isDefaultValue}
                />
              );
            })}
          </div>
        </Then>
        <Else>
          <div className={styles.empty}>
            {emptyTxt || i18n.text("block.flow.node.vars.empty.hint")}
          </div>
        </Else>
      </If>
    </FlowCollapse>
  );
};

export default VarsInputs;
