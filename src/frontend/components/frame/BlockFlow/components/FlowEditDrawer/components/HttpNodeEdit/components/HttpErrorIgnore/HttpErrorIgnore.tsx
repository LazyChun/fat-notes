import React, { useContext, useState, useEffect } from "react";
import { FlowCollapse } from "../../../base";
import { useI18n, useFlowNode } from "hooks";
import { Space, Switch } from "antd";
import { Tip } from "components";
import { InfoCircleOutlined } from "@ant-design/icons";
import { FlowNodeContext } from "contexts";
import { When } from "react-if";
import Editor, { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import styles from "./HttpErrorIgnore.less";

loader.config({ monaco });

// 默认的错误输出JSON
const DEFAULT_ERROR_OUT_JSON = JSON.stringify(
  {
    data: {},
    code: 200,
    message: "",
  },
  null,
  2
);

// HttpErrorIgnore配置
const HttpErrorIgnore = () => {
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode } = useFlowNode<LogicFlow.HttpNode>();
  const tNode = node as LogicFlow.HttpNode;

  const [validateStatus, setValidateStatus] = useState<"success" | "error">(
    "success"
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 开启/关闭异常忽略
  const handleEnableChange = (checked: boolean) => {
    onUpdateNode({
      ...tNode,
      enableErrorIgnore: checked,
      errorOutJson: checked
        ? tNode.errorOutJson || DEFAULT_ERROR_OUT_JSON
        : tNode.errorOutJson,
    });
  };

  // 更新默认输出JSON
  const handleEditorChange = (value: string | undefined) => {
    const newValue = value || "";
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
    onUpdateNode({
      ...tNode,
      errorOutJson: newValue,
    });
  };

  // 校验初始JSON
  useEffect(() => {
    if (tNode.enableErrorIgnore && tNode.errorOutJson) {
      try {
        JSON.parse(tNode.errorOutJson);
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
          {i18n.text("block.flow.node.config.http.request.errorIgnore")}
          <Tip
            text={i18n.text(
              "block.flow.node.config.http.request.errorIgnore.hint"
            )}
          >
            <InfoCircleOutlined />
          </Tip>
        </Space>
      }
      suffix={
        <Switch
          size="small"
          checked={tNode.enableErrorIgnore ?? false}
          onChange={handleEnableChange}
        />
      }
      clazzName={styles.container}
    >
      <div className={styles.content}>
        <div className={styles.hint}>
          {i18n.text("block.flow.node.config.http.request.errorIgnoreEmpty")}
        </div>
        <When condition={tNode.enableErrorIgnore}>
          <div className={styles.label}>
            {i18n.text(
              "block.flow.node.config.http.request.erorDefaultOutput"
            )}
            <span className={styles.required}>*</span>
          </div>
          <div
            className={`${styles.editorWrap} ${
              validateStatus === "error" ? styles.hasError : ""
            }`}
          >
            <Editor
              height="160px"
              language="json"
              value={tNode.errorOutJson || DEFAULT_ERROR_OUT_JSON}
              onChange={handleEditorChange}
              theme="vs-dark"
              options={{
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                fontSize: 12,
                tabSize: 2,
                formatOnPaste: true,
                automaticLayout: true,
                lineNumbers: "on",
                folding: false,
              }}
            />
          </div>
          <When condition={validateStatus === "error"}>
            <div className={styles.errorMsg}>{errorMsg}</div>
          </When>
        </When>
      </div>
    </FlowCollapse>
  );
};

export default HttpErrorIgnore;
