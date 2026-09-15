import React, { useEffect, useMemo, useState } from "react";
import styles from "./VarOutput.less";
import { Input, AutoComplete, Cascader } from "antd";
import { flow } from "utils";
import { Tip, IconButton } from "components";
import {
  PlusOutlined,
  MinusOutlined,
  ArrowsAltOutlined,
} from "@ant-design/icons";
import { get, isEmpty, isObject, keysIn, last, isArray } from "lodash";
import { useI18n } from "hooks";
import { VarConfigModal } from "./components";
import { When } from "react-if";

interface VarOutputProps {
  param: LogicFlow.OutParam;
  outParams: LogicFlow.OutParams;
  tipObj?: object;
  // 是否可以添加子变量
  varChildAddable?: boolean;
  onUpdateParam: (outParam: LogicFlow.OutParam) => void;
  // 删除参数
  onDelete: (id: string) => void;
  // 添加参数
  onAdd: (parentId: string, parentPath: string[]) => void;
  // 是否可编辑
  editable?: boolean;
  // 展示fieldKey
  showFieldKey?: boolean;
}

// 输出变量
const VarOutput = (props: VarOutputProps) => {
  const {
    param,
    varChildAddable = true,
    onUpdateParam,
    onAdd,
    onDelete,
    outParams,
    tipObj,
    editable = true,
    showFieldKey = true,
  } = props;
  const i18n = useI18n();
  const [modalVisible, setModalVisible] = useState(false);
  const dataType = param.dataType;
  const options = useMemo(() => {
    return flow.getFlowDataTypeOptions("noFile");
  }, []);
  const [dataTypeValue, dTypeItem] = useMemo(() => {
    const getPath = (opts: UI.Option[], target: string): string[] => {
      for (const opt of opts) {
        if (opt.value === target) {
          return [opt.value];
        }
        if (opt.children) {
          const path = getPath(opt.children, target);
          if (path.length > 0) {
            return [opt.value, ...path];
          }
        }
      }
      return [];
    };
    const dTypeValue = getPath(options, dataType);
    const dTypeItem = flow.getVarDataType(dataType);
    return [dTypeValue, dTypeItem];
  }, [options, dataType]);

  // 变更数据类型
  const handleChangeDataType = (values: string[]) => {
    const lastValue = last(values);
    onUpdateParam({ ...param, dataType: lastValue });
  };

  // 更新fieldKey
  const handleChangeFieldKey = (value: string) => {
    onUpdateParam({ ...param, fieldKey: value });
  };

  // 更新变量名称
  const handleChangeVarName = (value: string) => {
    onUpdateParam({ ...param, name: value });
  };

  const isTopParam = param.path?.length === 1;
  const varFieldKeyOptions = useMemo(() => {
    let obj = tipObj;
    for (let index = 0; index < param.path?.length; index++) {
      const pId = param.path?.[index];
      const outParam = outParams.find((item) => item.id === pId);
      const isLastOne = index === param.path?.length - 1;

      if (index > 0 && outParam) {
        if (isLastOne && isObject(obj)) {
          return keysIn(obj).map((key) => ({ label: key, value: key }));
        }
        obj = get(obj, outParam.fieldKey) || {};
      }
    }
    return [];
  }, [$.toKey(outParams), tipObj, param.path]);

  // 自动选择数据类型
  useEffect(() => {
    if (!param.path) return;
    let obj = tipObj;
    for (let index = 0; index < param.path.length; index++) {
      const pId = param.path[index];
      const outParam = outParams.find((item) => item.id === pId);
      const isLastOne = index === param.path.length - 1;
      if (index > 0 && outParam) {
        if (isLastOne) {
          const value = get(obj, outParam.fieldKey);
          const valueType = typeof value;
          let newType = "";
          if (isArray(value) && !isEmpty(value)) {
            const firstArrValue = value[0];
            switch (firstArrValue) {
              case "string":
                newType = "arrString";
                break;
              case "boolean":
                newType = "arrBoolean";
                break;
              case "number":
                newType = "arrNumber";
                break;
              case "object":
                newType = "arrObject";
                break;
            }
          } else {
            switch (valueType) {
              case "string":
                newType = "string";
                break;
              case "boolean":
                newType = "boolean";
                break;
              case "number":
                newType = "number";
                break;
              case "object":
                newType = "object";
                break;
            }
          }
          if (newType && newType !== param.dataType) {
            handleChangeDataType([newType]);
          }
        }
        obj = get(obj, outParam.fieldKey) || {};
      }
    }
  }, [param.fieldKey, tipObj]);
  return (
    <div className={styles.container}>
      <Input
        className={styles.varName}
        size={"small"}
        value={param.name}
        disabled={!editable}
        onChange={(e) => handleChangeVarName(e.target.value)}
        placeholder={i18n.text("block.flow.node.config.varName.placeholder")}
      />
      <When condition={showFieldKey}>
        <AutoComplete
          style={{ width: 80, minWidth: 80, maxWidth: 80 }}
          size={"small"}
          value={param.fieldKey}
          disabled={isTopParam || !editable}
          options={varFieldKeyOptions}
          placeholder={"input"}
          onChange={(value) => handleChangeFieldKey(value)}
        />
      </When>
      <Cascader
        value={dataTypeValue}
        options={options}
        allowClear={false}
        disabled={!editable}
        expandTrigger={"hover"}
        displayRender={(_label, options) => {
          const shortName =
            dTypeItem?.shortName ||
            String(options?.[options.length - 1]?.label || dataType || "");
          return (
            <div>
              <Tip title={options.map((item) => item.label).join("\\")}>
                <span>{shortName}</span>
              </Tip>
            </div>
          );
        }}
        style={{ width: 62, minWidth: 62, maxWidth: 62 }}
        size={"small"}
        onChange={handleChangeDataType}
      />
      <When condition={editable}>
        <div className={styles.actions}>
          <IconButton
            size={20}
            type={"icon"}
            onClick={() => setModalVisible(true)}
          >
            <ArrowsAltOutlined />
          </IconButton>
          <When condition={varChildAddable}>
            <IconButton
              onClick={() => onAdd(param.id, param.path)}
              size={20}
              type={"icon"}
            >
              <PlusOutlined />
            </IconButton>
          </When>

          <IconButton
            onClick={() => onDelete(param.id)}
            size={20}
            type={"icon"}
          >
            <MinusOutlined />
          </IconButton>
        </div>
      </When>
      <VarConfigModal
        visible={modalVisible}
        onCancel={() => setModalVisible(false)}
        onOk={(data) => {
          onUpdateParam({
            ...param,
            description: data.description,
            mockData: data.mockData,
          });
          setModalVisible(false);
        }}
        description={param.description}
        mockData={param.mockData}
        dataType={param.dataType}
      />
    </div>
  );
};

export default VarOutput;
