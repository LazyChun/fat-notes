import React, { useState, useEffect } from "react";
import styles from "./VarConfigModal.less";
import { Modal, Input, Space } from "antd";
import { useI18n } from "hooks";
import Editor, { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import { Tip, FatForm } from "components";
import { InfoCircleOutlined } from "@ant-design/icons";

loader.config({ monaco });

interface VarConfigModalProps {
  visible: boolean;
  onCancel: () => void;
  onOk: (data: { description?: string; mockData?: string }) => void;
  description?: string;
  mockData?: string;
  dataType: string;
}

const VarConfigModal = (props: VarConfigModalProps) => {
  const { visible, onCancel, onOk, description, mockData, dataType } = props;
  const [desc, setDesc] = useState(description);
  const [mData, setMData] = useState(mockData);
  const [validateStatus, setValidateStatus] = useState<"success" | "error">(
    "success"
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const i18n = useI18n();
  const isObject = dataType === "object";

  useEffect(() => {
    if (visible) {
      setDesc(description || "");
      const initVal = mockData || (isObject ? "{}" : "");
      setMData(initVal);
      if (isObject) {
        try {
          JSON.parse(initVal);
          setValidateStatus("success");
          setErrorMsg(null);
        } catch (e: any) {
          setValidateStatus("error");
          setErrorMsg(e.message);
        }
      } else {
        setValidateStatus("success");
        setErrorMsg(null);
      }
    }
  }, [visible, description, mockData, isObject]);

  const handleOk = () => {
    if (isObject && validateStatus === "error") {
      return;
    }
    let finalMockData = mData;
    if (isObject && mData) {
      try {
        const parsed = JSON.parse(mData);
        finalMockData = JSON.stringify(parsed, null, 2);
      } catch (e) {
        setValidateStatus("error");
        return;
      }
    }
    onOk({ description: desc, mockData: finalMockData });
  };

  const handleEditorChange = (val: string | undefined) => {
    const v = val || "";
    setMData(v);
    if (isObject) {
      try {
        JSON.parse(v);
        setValidateStatus("success");
        setErrorMsg(null);
      } catch (e: any) {
        setValidateStatus("error");
        setErrorMsg(e.message);
      }
    }
  };

  return (
    <Modal
      title={
        i18n.text("block.flow.node.config.param.info.title") ||
        "Variable Config"
      }
      open={visible}
      onOk={handleOk}
      onCancel={onCancel}
      width={700}
      destroyOnHidden
      mask={{ closable: false }}
      okButtonProps={{ disabled: isObject && validateStatus === "error" }}
    >
      <FatForm style={{ marginTop: 20 }}>
        <FatForm.Item
          label={i18n.text("block.flow.node.config.param.description")}
        >
          <Input.TextArea
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            rows={2}
            placeholder={i18n.text(
              "block.flow.node.config.param.description.placeholder"
            )}
          />
        </FatForm.Item>
        {isObject && (
          <FatForm.Item
            label={
              <Space>
                {i18n.text("block.flow.node.config.param.mockData")}
                <Tip
                  text={i18n.text(
                    "block.flow.node.config.param.mockData.hint"
                  )}
                >
                  <InfoCircleOutlined />
                </Tip>
              </Space>
            }
            validateStatus={validateStatus}
            help={errorMsg}
          >
            <div
              className={`${styles.monacoWrapper} ${
                validateStatus === "error" ? styles.hasError : ""
              }`}
            >
              <Editor
                height="300px"
                defaultLanguage="json"
                value={mData}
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
          </FatForm.Item>
        )}
      </FatForm>
    </Modal>
  );
};

export default VarConfigModal;
