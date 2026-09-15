import React, { useContext, useMemo } from "react";
import styles from "./ErrorHandle.less";
import { FlowCollapse } from "../index";
import { useI18n, useFlowNode } from "hooks";
import { Space, Input, Select } from "antd";
import { Tip } from "components";
import { InfoCircleOutlined } from "@ant-design/icons";
import { FlowNodeContext } from "contexts";
import Editor from "@monaco-editor/react";
import { When } from "react-if";

// Generate default value based on dataType
const getDefaultValueByType = (dataType: string): any => {
  switch (dataType) {
    case "string":
      return "";
    case "number":
      return 0;
    case "boolean":
      return false;
    case "object":
      return {};
    case "arrString":
    case "arrNumber":
    case "arrBoolean":
    case "arrObject":
      return [];
    default:
      return "";
  }
};

// Recursively build nested structure for a param and its children
const buildParamValue = (
  param: LogicFlow.OutParam,
  allParams: LogicFlow.OutParams
): any => {
  // Find all children of this param
  const children = allParams.filter((p) => p.parentId === param.id);

  // If it's an object type and has children, build nested structure
  if (param.dataType === "object" && children.length > 0) {
    const obj: Record<string, any> = {};
    children.forEach((child) => {
      const key = child.name || child.fieldKey || child.id;
      obj[key] = buildParamValue(child, allParams);
    });
    return obj;
  }

  // Otherwise return default value based on type
  return getDefaultValueByType(param.dataType);
};

// Generate default customReturnContent from outParams
const generateDefaultContent = (outParams: LogicFlow.OutParams): string => {
  if (!outParams || outParams.length === 0) {
    return "{}";
  }

  const result: Record<string, any> = {};
  // Only process root level params (no parentId)
  outParams
    .filter((param) => !param.parentId)
    .forEach((param) => {
      const key = param.name || param.fieldKey || param.id;
      result[key] = buildParamValue(param, outParams);
    });

  return JSON.stringify(result, null, 2);
};

const ErrorHandle = () => {
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode } = useFlowNode();

  const errorHandling = node.errorHandling || {
    timeLimit: 60,
    retryTimes: 0,
    exceptionHandling: "break",
    customReturnContent: "",
  };

  const handleUpdateErrorHandling = (
    updates: Partial<LogicFlow.ErrorHandling>
  ) => {
    onUpdateNode({
      ...node,
      errorHandling: {
        ...errorHandling,
        ...updates,
      },
    });
  };

  const handleTimeoutChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    // Only allow numeric input
    if (value === "" || /^\d+$/.test(value)) {
      handleUpdateErrorHandling({
        timeLimit: value === "" ? 0 : parseInt(value, 10),
      });
    }
  };

  const retryOptions = [
    {
      label: i18n.text("block.flow.node.config.error.retry.no"),
      value: 0,
    },
    {
      label: i18n.text("block.flow.node.config.error.retry.one"),
      value: 1,
    },
    {
      label: i18n.text("block.flow.node.config.error.retry.two"),
      value: 2,
    },
    {
      label: i18n.text("block.flow.node.config.error.retry.three"),
      value: 3,
    },
  ];

  const exceptionHandlingOptions = [
    {
      label: i18n.text("block.flow.node.config.error.handle.stop"),
      value: "break",
      hint: i18n.text("block.flow.node.config.error.handle.stop.hint"),
    },
    {
      label: i18n.text("block.flow.node.config.error.handle.customReturn"),
      value: "customReturn",
      hint: i18n.text("block.flow.node.config.error.handle.customReturn.hint"),
    },
    {
      label: i18n.text("block.flow.node.config.error.handle.excuteErrorStep"),
      value: "excuteErrorWay",
      hint: i18n.text(
        "block.flow.node.config.error.handle.excuteErrorStep.hint"
      ),
    },
  ];

  // Generate default content from outParams
  const defaultCustomContent = useMemo(() => {
    return generateDefaultContent(node.outParams);
  }, [node.outParams]);

  // Handle exception handling change
  const handleExceptionHandlingChange = (value: string) => {
    const updates: Partial<LogicFlow.ErrorHandling> = {
      exceptionHandling: value,
    };
    // When switching to customReturn, set default content if empty
    if (value === "customReturn" && !errorHandling.customReturnContent) {
      updates.customReturnContent = defaultCustomContent;
    }
    handleUpdateErrorHandling(updates);
  };

  return (
    <FlowCollapse
      title={
        <Space>
          {i18n.text("block.flow.node.config.error.title")}
          <Tip text={i18n.text("block.flow.node.config.error.hint")}>
            <InfoCircleOutlined />
          </Tip>
        </Space>
      }
      clazzName={styles.container}
    >
      <div className={styles.content}>
        <div className={styles.formFields}>
          <div className={styles.formItem}>
            <div className={styles.label}>
              {i18n.text("block.flow.node.config.error.timeout.time")}
            </div>
            <Input
              size="small"
              value={errorHandling.timeLimit}
              onChange={handleTimeoutChange}
              placeholder="60"
              suffix="s"
            />
          </div>

          <div className={styles.formItem}>
            <div className={styles.label}>
              {i18n.text("block.flow.node.config.error.retry.times")}
            </div>
            <Select
              size="small"
              value={errorHandling.retryTimes}
              onChange={(value) =>
                handleUpdateErrorHandling({ retryTimes: value })
              }
              options={retryOptions}
            />
          </div>

          <div className={styles.formItem}>
            <div className={styles.label}>
              {i18n.text("block.flow.node.config.error.handle.title")}
            </div>
            <Select
              size="small"
              value={errorHandling.exceptionHandling}
              onChange={handleExceptionHandlingChange}
              options={exceptionHandlingOptions}
              style={{ minWidth: 160 }}
              optionRender={(option) => (
                <Tip text={option.data.hint} placement="left">
                  <div className={styles.optionWithTip}>{option.label}</div>
                </Tip>
              )}
            />
          </div>
        </div>

        <When condition={errorHandling.exceptionHandling === "customReturn"}>
          <div className={styles.editorSection}>
            <div className={styles.editorLabel}>
              {i18n.text(
                "block.flow.node.config.error.handle.customReturn.content"
              )}
            </div>
            <div className={styles.editorWrapper}>
              <Editor
                height="200px"
                defaultLanguage="json"
                value={errorHandling.customReturnContent || ""}
                onChange={(value) =>
                  handleUpdateErrorHandling({
                    customReturnContent: value || "",
                  })
                }
                theme="vs-dark"
                options={{
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  fontSize: 12,
                  lineNumbers: "on",
                  readOnly: false,
                  automaticLayout: true,
                }}
              />
            </div>
          </div>
        </When>
      </div>
    </FlowCollapse>
  );
};

export default ErrorHandle;
