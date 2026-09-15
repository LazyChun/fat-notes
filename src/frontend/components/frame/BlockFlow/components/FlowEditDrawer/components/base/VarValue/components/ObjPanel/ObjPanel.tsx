import React, { useState, useEffect } from "react";
import styles from "./ObjPanel.less";
import { Button, Modal, ButtonProps, Form } from "antd";
import { EditOutlined, FileTextOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { omit } from "lodash";
import Editor, { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import { Tip } from "components";

loader.config({ monaco });

interface ObjPanelProps extends ButtonProps {
  value?: string;
  onUpdateValue: (value: string) => void;
}

const ObjPanel = (props: ObjPanelProps) => {
  const { value, onUpdateValue } = props;
  const [visible, setVisible] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [validateStatus, setValidateStatus] = useState<"success" | "error">(
    "success"
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const i18n = useI18n();

  useEffect(() => {
    if (visible) {
      const initVal = value || "{}";
      setEditValue(initVal);
      // Initial validation
      try {
        JSON.parse(initVal);
        setValidateStatus("success");
        setErrorMsg(null);
      } catch (e: any) {
        setValidateStatus("error");
        setErrorMsg(e.message);
      }
    }
  }, [visible, value]);

  const handleOk = () => {
    if (validateStatus === "error") {
      return;
    }
    try {
      const parsed = JSON.parse(editValue);
      onUpdateValue(JSON.stringify(parsed, null, 2));
      setVisible(false);
    } catch (e) {
      // Should not happen if validateStatus is success, but double check
      setValidateStatus("error");
    }
  };

  const handleEditorChange = (val: string | undefined) => {
    const v = val || "";
    setEditValue(v);
    try {
      JSON.parse(v);
      setValidateStatus("success");
      setErrorMsg(null);
    } catch (e: any) {
      setValidateStatus("error");
      setErrorMsg(e.message);
    }
  };

  return (
    <>
      <Tip
        type="tooltip"
        noTipWhen={!value}
        text={
          value ? (
            <div className={styles.valuePreview}>
              <pre>{value}</pre>
            </div>
          ) : (
            i18n.text("block.flow.node.config.varValue.editObject") ||
            "Edit Object"
          )
        }
      >
        <Button
          {...omit(props, ["value", "onUpdateValue"])}
          size="small"
          icon={value ? <FileTextOutlined /> : <EditOutlined />}
          onClick={() => setVisible(true)}
          className={value ? styles.hasValue : ""}
        >
          {value ? (
            <div className={styles.valueText}>{value}</div>
          ) : (
            i18n.text("block.flow.node.config.varValue.editObject")
          )}
        </Button>
      </Tip>
      <Modal
        title={
          i18n.text("block.flow.node.config.varValue.editObject") ||
          "Edit Object"
        }
        open={visible}
        onOk={handleOk}
        onCancel={() => setVisible(false)}
        width={700}
        destroyOnClose
        maskClosable={false}
        okButtonProps={{ disabled: validateStatus === "error" }}
      >
        <div className={styles.editorContainer}>
          <Form.Item
            validateStatus={validateStatus}
            help={errorMsg}
            style={{ marginBottom: 0 }}
          >
            <div
              className={`${styles.monacoWrapper} ${
                validateStatus === "error" ? styles.hasError : ""
              }`}
            >
              <Editor
                height="400px"
                defaultLanguage="json"
                value={editValue}
                onChange={handleEditorChange}
                options={{
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  fontSize: 14,
                  tabSize: 2,
                  formatOnPaste: true,
                  automaticLayout: true,
                  lineNumbers: "off",
                  folding: false,
                  glyphMargin: false,
                  lineDecorationsWidth: 0,
                  lineNumbersMinChars: 0,
                }}
              />
            </div>
          </Form.Item>
        </div>
      </Modal>
    </>
  );
};

export default ObjPanel;
