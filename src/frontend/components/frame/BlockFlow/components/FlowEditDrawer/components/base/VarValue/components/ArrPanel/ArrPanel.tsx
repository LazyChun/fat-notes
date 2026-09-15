import React, { useState, useEffect } from "react";
import styles from "./ArrPanel.less";
import { Button, Modal, ButtonProps, Form } from "antd";
import { EditOutlined, FileTextOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { omit } from "lodash";
import Editor, { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import { Tip } from "components";

loader.config({ monaco });

interface ArrPanelProps extends ButtonProps {
  value?: string;
  onUpdateValue: (value: string) => void;
  dataType: string;
}

const ArrPanel = (props: ArrPanelProps) => {
  const { value, onUpdateValue, dataType } = props;
  const [visible, setVisible] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [validateStatus, setValidateStatus] = useState<"success" | "error">(
    "success"
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const i18n = useI18n();

  const validate = (val: string) => {
    try {
      const parsed = JSON.parse(val);
      if (!Array.isArray(parsed)) {
        return (
          i18n.text("block.flow.node.config.varValue.mustBeArray") ||
          "Must be an Array"
        );
      }

      for (let i = 0; i < parsed.length; i++) {
        const item = parsed[i];
        let valid = true;
        let typeName = "";

        switch (dataType) {
          case "arrString":
            typeName = "String";
            if (typeof item !== "string") valid = false;
            break;
          case "arrTime":
            typeName = "String (Time)";
            if (typeof item !== "string") valid = false;
            break;
          case "arrNumber":
            typeName = "Number";
            if (typeof item !== "number") valid = false;
            break;
          case "arrBoolean":
            typeName = "Boolean";
            if (typeof item !== "boolean") valid = false;
            break;
          case "arrObject":
            typeName = "Object";
            if (
              typeof item !== "object" ||
              item === null ||
              Array.isArray(item)
            )
              valid = false;
            break;
          default:
            // No strict type check for unknown types, or treat as error?
            // Assuming strict check is only for known types.
            break;
        }

        if (!valid) {
          return (
            i18n.text("block.flow.node.config.varValue.itemTypeMismatch", {
              index: String(i + 1),
              type: typeName,
            }) || `Item at index ${i} must be of type ${typeName}`
          );
        }
      }
      return null;
    } catch (e: any) {
      return e.message;
    }
  };

  useEffect(() => {
    if (visible) {
      const initVal = value || "[]";
      setEditValue(initVal);
      // Initial validation
      const error = validate(initVal);
      if (error) {
        setValidateStatus("error");
        setErrorMsg(error);
      } else {
        setValidateStatus("success");
        setErrorMsg(null);
      }
    }
  }, [visible, value, dataType]);

  const handleOk = () => {
    if (validateStatus === "error") {
      return;
    }
    try {
      const parsed = JSON.parse(editValue);
      onUpdateValue(JSON.stringify(parsed, null, 2));
      setVisible(false);
    } catch (e) {
      setValidateStatus("error");
    }
  };

  const handleEditorChange = (val: string | undefined) => {
    const v = val || "";
    setEditValue(v);
    const error = validate(v);
    if (error) {
      setValidateStatus("error");
      setErrorMsg(error);
    } else {
      setValidateStatus("success");
      setErrorMsg(null);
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
            i18n.text("block.flow.node.config.varValue.editArray") ||
            "Edit Array"
          )
        }
      >
        <Button
          {...omit(props, ["value", "onUpdateValue", "dataType"])}
          size="small"
          icon={value ? <FileTextOutlined /> : <EditOutlined />}
          onClick={() => setVisible(true)}
          className={value ? styles.hasValue : ""}
        >
          {value ? (
            <div className={styles.valueText}>{value}</div>
          ) : (
            i18n.text("block.flow.node.config.varValue.editArray") ||
            "Edit Array"
          )}
        </Button>
      </Tip>
      <Modal
        title={
          i18n.text("block.flow.node.config.varValue.editArray") ||
          "Edit Array"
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

export default ArrPanel;
