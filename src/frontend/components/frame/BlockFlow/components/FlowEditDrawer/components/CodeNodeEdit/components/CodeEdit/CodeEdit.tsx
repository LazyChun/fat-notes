import React, { useEffect } from "react";
import styles from "./CodeEdit.less";
import { FlowCollapse } from "../../../base";
import { useI18n } from "hooks";
import {
  isPlaceholderCode,
  resolveDefaultCode,
} from "@/locales/code/defaultCode";
import { ExpandAltOutlined } from "@ant-design/icons";
import Editor from "@monaco-editor/react";
import { CodeEditDrawer } from "./components";

interface CodeEditProps {
  codeValue?: string;
  codeType?: string;
  onUpdateCode: (code: string) => void;
  onUpdateCodeType?: (type: string) => void;
  node: LogicFlow.CodeNode;
  visible: boolean;
  setVisible: (visible: boolean) => void;
}

const CodeEdit = (props: CodeEditProps) => {
  const {
    codeValue,
    onUpdateCode,
    codeType,
    onUpdateCodeType,
    node,
    visible,
    setVisible,
  } = props;
  const i18n = useI18n();

  const inParams = node.inParams;

  // Function to map data type to TypeScript type
  const mapDataTypeToTs = (dataType: string): string => {
    switch (dataType) {
      case "string":
        return "string";
      case "number":
        return "number";
      case "boolean":
        return "boolean";
      case "time":
        return "string"; // Time is represented as string in JavaScript
      case "object":
        return "any"; // Using 'any' for objects to allow flexible structure
      case "arrString":
        return "string[]";
      case "arrNumber":
        return "number[]";
      case "arrBoolean":
        return "boolean[]";
      case "arrTime":
        return "string[]"; // Array of time strings
      case "arrObject":
        return "any[]"; // Array of objects
      case "fileDefault":
      case "fileImg":
      case "fileVideo":
      case "fileAudio":
      case "fileTxt":
      case "fileJson":
      case "fileExcel":
      case "fileCode":
      case "fileXml":
      case "fileZip":
        return "any"; // Files are complex objects
      case "arrFileDefault":
      case "arrFileImg":
        return "any[]"; // Array of file objects
      default:
        return "any"; // Default to any for unknown types
    }
  };

  // Function to map data type to Python type
  const mapDataTypeToPy = (dataType: string): string => {
    switch (dataType) {
      case "string":
        return "str";
      case "number":
        return "float";
      case "boolean":
        return "bool";
      case "time":
        return "str";
      case "object":
        return "Dict[str, Any]";
      case "arrString":
        return "List[str]";
      case "arrNumber":
        return "List[float]";
      case "arrBoolean":
        return "List[bool]";
      case "arrTime":
        return "List[str]";
      case "arrObject":
        return "List[Dict[str, Any]]";
      case "fileDefault":
      case "fileImg":
      case "fileVideo":
      case "fileAudio":
      case "fileTxt":
      case "fileJson":
      case "fileExcel":
      case "fileCode":
      case "fileXml":
      case "fileZip":
        return "Any";
      case "arrFileDefault":
      case "arrFileImg":
        return "List[Any]";
      default:
        return "Any";
    }
  };

  // Function to generate Args interface/type based on inParams
  const generateArgsDeclaration = (codeType: string = "javascript"): string => {
    if (!inParams || inParams.length === 0) {
      return "";
    }

    const paramsWithNames = inParams.filter((param) => param.name);
    if (paramsWithNames.length === 0) {
      return "";
    }

    if (codeType === "python") {
      // For Python, generate a type hint comment
      const paramDeclarations = paramsWithNames
        .map((param) => {
          const pyType = mapDataTypeToPy(param.dataType);
          const name = param.name || "unnamed";
          return `        self.${name}: ${pyType} = params.get("${name}")`;
        })
        .join("\n");

      return (
        `# Args type definition for input parameters\n` +
        `from typing import Dict, List, Any\n` +
        `\nclass Args:\n` +
        `    def __init__(self, params: Dict[str, Any]):\n` +
        `        self.params = params\n` +
        `${paramDeclarations}\n\n`
      );
    } else {
      // For JavaScript/TypeScript, generate interface
      const paramDeclarations = paramsWithNames
        .map((param) => {
          const tsType = mapDataTypeToTs(param.dataType);
          return `    "${param.name}": ${tsType};`;
        })
        .join("\n");

      return (
        `// Args type definition for input parameters\n` +
        `interface Args {\n` +
        `  params: {\n${paramDeclarations}\n  };\n` +
        `}\n\n`
      );
    }
  };

  useEffect(() => {
    // 如果没有code 默认赋值
    if (isPlaceholderCode(codeValue)) {
      const nextCodeType = codeType || "javascript";
      if (!codeType && onUpdateCodeType) {
        onUpdateCodeType(nextCodeType);
        return;
      }
      onUpdateCode(resolveDefaultCode(nextCodeType, i18n.text));
    }
  }, [codeValue, codeType, onUpdateCodeType]);

  const handleEditorChange = (value: string | undefined) => {
    onUpdateCode(value || "");
  };

  // Process the code value to include Args declaration for display purposes only
  const getDisplayCodeValue = (code?: string) => {
    const cValue = code || codeValue;
    const argsDeclaration = generateArgsDeclaration(codeType || "javascript");
    if (!argsDeclaration) return cValue || "";

    // Check if Args is already defined in the code
    if (
      cValue?.includes("interface Args") ||
      cValue?.includes("class Args") ||
      cValue?.includes("# Args type definition")
    ) {
      return cValue || "";
    }

    return argsDeclaration + (cValue || "");
  };

  return (
    <>
      <FlowCollapse
        clazzName={styles.container}
        title={
          <div className={styles.title}>
            <span>{i18n.text("block.flow.node.config.code.title")}</span>
          </div>
        }
        suffix={
          <div
            className={styles.btn}
            onClick={(e) => {
              e.stopPropagation();
              setVisible(true);
            }}
          >
            <ExpandAltOutlined />
            {i18n.text("block.flow.node.config.code.editCode.btn")}
          </div>
        }
      >
        <div className={styles.codeWrap}>
          <Editor
            height="100%"
            language={codeType || "javascript"}
            value={getDisplayCodeValue()}
            theme="vs-dark"
            options={{
              readOnly: true,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              fontSize: 12,
              lineNumbers: "on",
              folding: false,
              domReadOnly: true,
            }}
          />
        </div>
      </FlowCollapse>
      <CodeEditDrawer
        visible={visible}
        onClose={() => setVisible(false)}
        codeValue={codeValue}
        codeType={codeType}
        onUpdateCodeType={onUpdateCodeType}
        node={node}
        getDisplayCodeValue={getDisplayCodeValue}
        handleEditorChange={handleEditorChange}
      />
    </>
  );
};

export default CodeEdit;
