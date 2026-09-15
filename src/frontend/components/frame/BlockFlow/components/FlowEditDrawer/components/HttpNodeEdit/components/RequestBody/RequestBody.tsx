import React, { useContext, useState, useEffect } from "react";
import { FlowCollapse } from "../../../base";
import { useI18n, useFlowNode } from "hooks";
import { Space, Select, Form } from "antd";
import { Tip } from "components";
import { InfoCircleOutlined } from "@ant-design/icons";
import { FlowNodeContext } from "contexts";
import Editor, { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import { When } from "react-if";
import styles from "./RequestBody.less";

loader.config({ monaco });

// RequestBody配置
const RequestBody = () => {
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode } = useFlowNode<LogicFlow.HttpNode>();
  const tNode = node as LogicFlow.HttpNode;

  const [validateStatus, setValidateStatus] = useState<"success" | "error">(
    "success"
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const bodyTypeOptions = [
    { label: "None", value: "none" },
    { label: "JSON", value: "json" },
    { label: "Raw Text", value: "rawText" },
  ];

  const handleBodyTypeChange = (value: string) => {
    onUpdateNode({
      ...tNode,
      reqBodyType: value,
      reqBodyContent:
        value === "json" ? "{}" : value === "rawText" ? "" : undefined,
    });
  };

  const handleEditorChange = (value: string | undefined) => {
    const newValue = value || "";
    if (tNode.reqBodyType === "json") {
      try {
        JSON.parse(newValue);
        setValidateStatus("success");
        setErrorMsg(null);
      } catch (e: any) {
        setValidateStatus("error");
        setErrorMsg(
          i18n.text("block.flow.node.config.http.request.body.jsonError") ||
            "Invalid JSON format"
        );
      }
    }
    onUpdateNode({
      ...tNode,
      reqBodyContent: newValue,
    });
  };

  // Validate JSON on mount
  useEffect(() => {
    if (tNode.reqBodyType === "json" && tNode.reqBodyContent) {
      try {
        JSON.parse(tNode.reqBodyContent);
        setValidateStatus("success");
        setErrorMsg(null);
      } catch (e: any) {
        setValidateStatus("error");
        setErrorMsg(
          i18n.text("block.flow.node.config.http.request.body.jsonError") ||
            "Invalid JSON format"
        );
      }
    }
  }, []);

  return (
    <FlowCollapse
      title={
        <Space>
          {i18n.text("block.flow.node.config.http.request.body")}
          <Tip
            text={i18n.text("block.flow.node.config.http.request.body.hint")}
          >
            <InfoCircleOutlined />
          </Tip>
        </Space>
      }
      clazzName={styles.container}
    >
      <div className={styles.content}>
        <div className={styles.formItem}>
          <Select
            size="small"
            value={tNode.reqBodyType || "none"}
            onChange={handleBodyTypeChange}
            options={bodyTypeOptions}
          />
        </div>

        <When
          condition={
            tNode.reqBodyType === "json" || tNode.reqBodyType === "rawText"
          }
        >
          <Form.Item
            validateStatus={
              tNode.reqBodyType === "json" ? validateStatus : undefined
            }
            help={tNode.reqBodyType === "json" ? errorMsg : null}
            style={{ marginBottom: 0 }}
          >
            <div
              className={`${styles.editorWrapper} ${
                validateStatus === "error" && tNode.reqBodyType === "json"
                  ? styles.hasError
                  : ""
              }`}
            >
              <Editor
                height="200px"
                defaultLanguage={
                  tNode.reqBodyType === "json" ? "json" : "plaintext"
                }
                value={tNode.reqBodyContent || ""}
                onChange={handleEditorChange}
                theme="vs-dark"
                options={{
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  fontSize: 12,
                  lineNumbers: "on",
                  readOnly: false,
                  automaticLayout: true,
                  placeholder:
                    tNode.reqBodyType === "json"
                      ? i18n.text(
                          "block.flow.node.config.http.request.body.json.placeholder"
                        )
                      : i18n.text(
                          "block.flow.node.config.http.request.body.rawText.placeholder"
                        ),
                }}
              />
            </div>
          </Form.Item>
        </When>
      </div>
    </FlowCollapse>
  );
};

export default RequestBody;
