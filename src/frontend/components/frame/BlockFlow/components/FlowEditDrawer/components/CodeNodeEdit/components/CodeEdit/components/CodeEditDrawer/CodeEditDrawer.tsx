import React, { useEffect } from "react";
import styles from "./CodeEditDrawer.less";
import { FlowIcon } from "../../../../../base";
import { useI18n } from "hooks";
import { Drawer, Select } from "antd";
import Editor from "@monaco-editor/react";
import { Tip } from "components";
import { useSafeState } from "ahooks";
import CodeAiGenerate from "./components/CodeAiGenerate/CodeAiGenerate";

interface CodeEditDrawerProps {
  visible: boolean;
  onClose: () => void;
  codeValue?: string;
  codeType?: string;
  onUpdateCodeType?: (type: string) => void;
  node: LogicFlow.CodeNode;
  getDisplayCodeValue: (code?: string) => string;
  handleEditorChange: (value: string | undefined) => void;
}

const CodeEditDrawer: React.FC<CodeEditDrawerProps> = (props) => {
  const {
    visible,
    onClose,
    codeValue,
    codeType,
    onUpdateCodeType,
    node,
    getDisplayCodeValue,
    handleEditorChange,
  } = props;

  const i18n = useI18n();
  const [codeStr, setCodeStr] = useSafeState<string>();

  // Function to handle language change with confirmation
  const handleLanguageChange = async (val: string) => {
    // Check if code has been edited (not empty and different from initial value)
    if (
      codeStr &&
      codeStr.trim() !== "" &&
      codeStr.trim() !== codeValue.trim()
    ) {
      const confirmed = await $.confirm(
        i18n.text("block.flow.node.config.code.editCode.changeLang.title"),
        i18n.text("block.flow.node.config.code.editCode.changeLang.hint"),
      );

      if (confirmed) {
        onUpdateCodeType?.(val);
      }
    } else {
      // If no code has been edited, switch directly
      onUpdateCodeType?.(val);
    }
    setCodeStr(undefined);
  };
  const handleClose = () => {
    // Call onUpdateCode when closing the drawer to ensure any changes are saved
    handleEditorChange(codeStr ?? codeValue ?? "");
    setCodeStr(undefined);
    const timer = setTimeout(() => {
      onClose();
      clearTimeout(timer);
    }, 0);
  };
  useEffect(() => {
    if (!codeStr && codeValue !== codeStr) {
      setCodeStr(codeValue);
    }
  }, [codeValue, codeStr]);

  return (
    <Drawer
      title={
        <div className={styles.drawerTitle}>
          <div className={styles.nodeName}>
            <FlowIcon nodeType={node?.type} />
            <div>{node?.name || "--"}</div>
          </div>
          <Tip text={i18n.text("common.code.language")}>
            <Select
              style={{ width: 120 }}
              size={"small"}
              value={codeType || "javascript"}
              onChange={handleLanguageChange}
              options={[
                { label: "JavaScript", value: "javascript" },
                { label: "Python", value: "python" },
              ]}
            />
          </Tip>
        </div>
      }
      extra={
        <CodeAiGenerate
          codeType={codeType}
          code={getDisplayCodeValue(codeStr ?? codeValue)}
          node={node}
          onApply={setCodeStr}
        />
      }
      open={visible}
      onClose={handleClose}
      size={800}
      destroyOnHidden
      styles={{ body: { padding: 8 } }}
    >
      <div className={styles.drawerContainer}>
        <div className={styles.editor}>
          <Editor
            height="100%"
            language={codeType || "javascript"}
            value={getDisplayCodeValue(codeStr)}
            onChange={setCodeStr}
            theme="vs-dark"
            options={{
              minimap: { enabled: false },
              fontSize: 14,
              tabSize: 2,
              scrollBeyondLastLine: false,
              automaticLayout: true,
              renderValidationDecorations: "off",
            }}
          />
        </div>
      </div>
    </Drawer>
  );
};

export default CodeEditDrawer;
