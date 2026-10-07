import React, { useEffect, useMemo, useRef, useState } from "react";
import styles from "./McpToolFileEditor.less";
import { Alert, Button, Empty, Space, Spin, Tooltip, message } from "antd";
import {
  CopyOutlined,
  EditOutlined,
  EyeOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import { useI18n } from "hooks";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import Editor, { loader } from "@monaco-editor/react";
import MDEditor from "@uiw/react-md-editor";
import * as monaco from "monaco-editor";
import "@uiw/react-markdown-preview/markdown.css";
import McpToolActiveSwitch from "../McpToolActiveSwitch/McpToolActiveSwitch";
import ExportDirField from "../../../ExportDirField/ExportDirField";
import { If, Then, Else } from "react-if";

loader.config({ monaco });

interface McpToolFileEditorProps {
  toolId: string;
  loading: boolean;
  selectedRelPath: string | null;
  selectedIsDir: boolean;
  content: string;
  hasUnsaved: boolean;
  onChange: (content: string) => void;
  onSave: () => Promise<void>;
}

const PYTHON_MCP_TOOL_SNIPPET = `@mcp_tool
def hello(name: str = "world"):
    return {"message": f"hello {name}"}
`;

const McpToolFileEditor: React.FC<McpToolFileEditorProps> = (props) => {
  const {
    toolId,
    loading,
    selectedRelPath,
    selectedIsDir,
    content,
    hasUnsaved,
    onChange,
    onSave,
  } = props;
  const i18n = useI18n();
  const [building, setBuilding] = useState(false);

  const handleBuild = async () => {
    if (building) return;
    setBuilding(true);
    try {
      const resp = await $.post<{ success: boolean; active: boolean }>(
        "app/extension/buildMcpTool",
        { toolId },
      );
      if (!resp.isOk) {
        message.error(resp.message || "构建失败");
        return;
      }
      message.success("构建成功");
      window.dispatchEvent(
        new CustomEvent("mcp-tool-built", { detail: { toolId } }),
      );
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "构建失败";
      message.error(errorMessage);
    } finally {
      setBuilding(false);
    }
  };

  const language = useMemo(() => {
    const relPath = String(selectedRelPath || "");
    const dot = relPath.lastIndexOf(".");
    const ext = dot >= 0 ? relPath.slice(dot + 1).toLowerCase() : "";
    if (ext === "md" || ext === "markdown") return "markdown";
    if (ext === "py") return "python";
    if (ext === "ts" || ext === "tsx") return "typescript";
    if (ext === "js" || ext === "jsx") return "javascript";
    if (ext === "json") return "json";
    if (ext === "yml" || ext === "yaml") return "yaml";
    return "plaintext";
  }, [selectedRelPath]);

  const saveRef = useRef(onSave);
  saveRef.current = onSave;
  const isMarkdownFile = language === "markdown";
  const isPythonFile = language === "python";
  const [previewMode, setPreviewMode] = useState(false);

  useEffect(() => {
    setPreviewMode(false);
  }, [selectedRelPath]);

  const handleEditorDidMount = (
    editor: monaco.editor.IStandaloneCodeEditor,
    monacoInstance: typeof monaco,
  ) => {
    editor.addCommand(
      monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.KeyS,
      () => {
        void saveRef.current();
      },
    );
  };

  const appendPythonSnippet = () => {
    if (!isPythonFile) return;
    const next = content
      ? `${content.trimEnd()}\n\n${PYTHON_MCP_TOOL_SNIPPET}`
      : PYTHON_MCP_TOOL_SNIPPET;
    onChange(next);
  };

  const buildActions = (
    <div className={styles.buildActions}>
      <McpToolActiveSwitch toolId={toolId} />
      <Tip placement={"bottom"} hideArrow text={"构建MCP Tool"}>
        <Icon
          onClick={handleBuild}
          size={16}
          button
          type={IconType.TOOLS}
          className={building ? "animate-spin" : ""}
        />
      </Tip>
    </div>
  );

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.filePath} title={selectedRelPath}>
          {selectedRelPath}
          {hasUnsaved ? <span className={styles.unsavedDot} /> : null}
        </div>
        <Space>
          {buildActions}
          {isMarkdownFile ? (
            <Tooltip
              title={i18n.text(
                previewMode
                  ? "ai.skill.editor.markdown.edit"
                  : "ai.skill.editor.markdown.preview",
              )}
            >
              <Button
                icon={previewMode ? <EditOutlined /> : <EyeOutlined />}
                onClick={() => setPreviewMode((prev) => !prev)}
                disabled={loading}
              />
            </Tooltip>
          ) : null}
          <Button
            icon={<SaveOutlined />}
            type={"primary"}
            disabled={!hasUnsaved || loading}
            onClick={() => void onSave()}
          >
            {i18n.text("common.save")}
          </Button>
        </Space>
      </div>
      <ExportDirField
        variant="bar"
        extensionType="mcpTool"
        extensionId={toolId}
      />
      {isPythonFile ? (
        <div className={styles.hintWrap}>
          <Alert
            type="info"
            showIcon
            title={i18n.text("ai.mcpTool.editor.python.hint")}
            action={
              <Button
                size="small"
                icon={<CopyOutlined />}
                onClick={appendPythonSnippet}
              >
                {i18n.text("ai.mcpTool.editor.python.insert")}
              </Button>
            }
          />
        </div>
      ) : null}
      <div className={styles.body}>
        <If condition={!selectedRelPath || selectedIsDir}>
          <div className={styles.emptyWrap}>
            <Empty description={i18n.text("ai.mcpTool.editor.dir.hint")} />
          </div>
        </If>
        <Spin style={{ height: "100%" }} spinning={loading}>
          {isMarkdownFile && previewMode ? (
            <div className={styles.markdownPreview}>
              <MDEditor.Markdown source={content || ""} />
            </div>
          ) : (
            <Editor
              height="100%"
              language={language}
              value={content}
              onMount={handleEditorDidMount}
              onChange={(value) => {
                onChange(value || "");
              }}
              options={{
                minimap: { enabled: false },
                fontSize: 13,
                wordWrap: "on",
                automaticLayout: true,
              }}
            />
          )}
        </Spin>
      </div>
    </div>
  );
};

export default McpToolFileEditor;
