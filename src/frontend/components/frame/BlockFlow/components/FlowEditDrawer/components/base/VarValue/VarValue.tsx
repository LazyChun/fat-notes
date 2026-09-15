import React, { useMemo } from "react";
import dayjs from "dayjs";
import {
  Space,
  Input,
  Form,
  Cascader,
  DatePicker,
  Select,
  InputNumber,
  Upload,
  Button,
} from "antd";
import { useI18n } from "hooks";
import { flow, basic, time } from "utils";
import { last } from "lodash";
import { Tip, Icon } from "components";
import { IconType } from "enums";
import styles from "./VarValue.less";
import { Switch, Case, Default } from "react-if";
import { UploadOutlined } from "@ant-design/icons";
import AutoSizer from "react-virtualized-auto-sizer";
import { ObjPanel, ArrPanel, VarRefButton } from "./components";
import { VarSelector } from "../";

interface VarValueProps {
  paramId: string;
  value: string;
  varRef?: LogicFlow.VarRef;
  dataType: string;
  dataTypeEditable?: boolean;
  onUpdateValue: (value: string) => void;
  onUpdateDataType: (dataType: string) => void;
  // 数据类型限制
  dataTypesRequired?: string[];
  onSelectVar: (varRef: LogicFlow.VarRef) => void;
  preNodes: LogicFlow.Node[];
  onClearValue?: () => void;
  isDefaultValue?: boolean;
}

const VarValue = (props: VarValueProps) => {
  const {
    paramId,
    value,
    dataType,
    onUpdateDataType,
    onUpdateValue,
    dataTypeEditable = true,
    preNodes,
    dataTypesRequired,
    onSelectVar,
    varRef,
    onClearValue,
    isDefaultValue,
  } = props;
  const i18n = useI18n();
  const options = useMemo(() => {
    return flow.getFlowDataTypeOptions(undefined, dataTypesRequired);
  }, [dataTypesRequired]);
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
    onUpdateDataType(lastValue);
  };

  // 空站位图标
  const suffixEmpty = useMemo(() => {
    return <div style={{ width: 16, height: 20 }}></div>;
  }, []);

  const refIconId = useMemo(() => {
    return "refVarId_" + basic.uuid();
  }, []);

  const placeholder = useMemo(() => {
    if (isDefaultValue) {
      return i18n.text("block.flow.node.config.varDefaultValue.placeholder");
    }
    return i18n.text("block.flow.node.config.varValue.placeholder");
  }, [i18n.locale, isDefaultValue]);

  return (
    <Form.Item
      style={{ marginBottom: 0, flex: 1 }}
      name={"inParam_value_" + paramId}
    >
      <Space.Compact style={{ flex: 1, width: "100%" }}>
        <Cascader
          value={dataTypeValue}
          options={options}
          disabled={!dataTypeEditable}
          allowClear={false}
          expandTrigger={"hover"}
          displayRender={(_label, options) => {
            return (
              <div>
                <Tip title={options.map((item) => item.label).join("\\")}>
                  <span>{dTypeItem.shortName}</span>
                </Tip>
              </div>
            );
          }}
          style={{ width: 62, minWidth: 62, maxWidth: 62 }}
          size={"small"}
          onChange={handleChangeDataType}
        />
        <Switch>
          <Case condition={value === flow.VAR_PARAM_FLAG && !!varRef}>
            <div style={{ flex: 1 }}>
              <AutoSizer disableWidth={false} disableHeight={false}>
                {({ width }) => {
                  return (
                    <VarRefButton
                      preNodes={preNodes}
                      varRef={varRef}
                      style={{ width: width }}
                      size={"small"}
                      onClear={() => onClearValue?.()}
                      onClick={() =>
                        document.getElementById(refIconId)?.click()
                      }
                    />
                  );
                }}
              </AutoSizer>
            </div>
          </Case>
          <Case condition={dataType === "boolean"}>
            <Select
              size={"small"}
              value={value}
              onChange={(val) => onUpdateValue(String(val))}
              options={[
                { label: "True", value: "true" },
                { label: "False", value: "false" },
              ]}
              placeholder={placeholder}
              suffixIcon={suffixEmpty}
            />
          </Case>
          <Case condition={dataType === "time"}>
            <DatePicker
              size={"small"}
              value={value ? dayjs(value, time.TIME_FORMAT) : undefined}
              onChange={(_date, dateString: string) =>
                onUpdateValue(dateString)
              }
              multiple={false}
              format={time.TIME_FORMAT}
              suffixIcon={suffixEmpty}
            />
          </Case>
          <Case condition={dataType === "number"}>
            <InputNumber
              controls={false}
              size={"small"}
              style={{ flex: 1 }}
              suffix={suffixEmpty}
              placeholder={placeholder}
              value={value}
              onChange={(val) => onUpdateValue(val == null ? "" : String(val))}
            />
          </Case>
          <Case condition={dataType.startsWith("file")}>
            <div style={{ flex: 1 }}>
              <AutoSizer disableWidth={false} disableHeight={false}>
                {({ width }) => {
                  return (
                    <Upload>
                      <Button
                        size={"small"}
                        style={{ width: width }}
                        icon={<UploadOutlined />}
                      >
                        {i18n.text("common.upload.file")}
                      </Button>
                    </Upload>
                  );
                }}
              </AutoSizer>
            </div>
          </Case>
          <Case condition={dataType.startsWith("arrFile")}>
            <div style={{ flex: 1 }}>
              <AutoSizer disableWidth={false} disableHeight={false}>
                {({ width }) => {
                  return (
                    <Upload>
                      <Button
                        size={"small"}
                        style={{ width: width }}
                        icon={<UploadOutlined />}
                      >
                        {i18n.text("common.upload.file")}
                      </Button>
                    </Upload>
                  );
                }}
              </AutoSizer>
            </div>
          </Case>
          <Case condition={dataType === "object"}>
            <div style={{ flex: 1 }}>
              <AutoSizer disableWidth={false} disableHeight={false}>
                {({ width }) => {
                  return (
                    <ObjPanel
                      value={value}
                      style={{ width }}
                      onUpdateValue={onUpdateValue}
                    />
                  );
                }}
              </AutoSizer>
            </div>
          </Case>
          <Case
            condition={
              dataType.startsWith("arr") && !dataType.startsWith("arrFile")
            }
          >
            <div style={{ flex: 1 }}>
              <AutoSizer disableWidth={false} disableHeight={false}>
                {({ width }) => {
                  return (
                    <ArrPanel
                      value={value}
                      style={{ width }}
                      dataType={dataType}
                      onUpdateValue={onUpdateValue}
                    />
                  );
                }}
              </AutoSizer>
            </div>
          </Case>
          <Default>
            <Input
              style={{ flex: 1 }}
              size={"small"}
              placeholder={placeholder}
              suffix={suffixEmpty}
              value={value}
              onChange={(e) => onUpdateValue(e.target.value)}
            />
          </Default>
        </Switch>
        <div className={styles.buttonWrap}>
          <VarSelector
            dataTypesRequired={dataTypesRequired}
            preNodes={preNodes}
            onSelectVar={onSelectVar}
            varRef={varRef}
          >
            <Icon
              id={refIconId}
              buttonClass={styles.buttonClass}
              button
              noStopPropagation={true}
              size={20}
              type={IconType.DATA_UNVERIFIED}
            />
          </VarSelector>
        </div>
      </Space.Compact>
    </Form.Item>
  );
};

export default VarValue;
