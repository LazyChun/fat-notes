import React, { useEffect, useMemo, useRef, useState } from "react";
import styles from "./SkillFileEditor.less";
import { Button, Empty, Space, Spin, Tooltip, message } from "antd";
import {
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
import SkillActiveSwitch from "../SkillActiveSwitch/SkillActiveSwitch";
import ExportDirField from "../../../ExportDirField/ExportDirField";
import { If, Else, Then } from "react-if";

loader.config({ monaco });

interface SkillFileEditorProps {
  skillId: string;
  localSkillName?: string;
  localSkillDescription?: string;
  loading: boolean;
  selectedRelPath: string | null;
  selectedIsDir: boolean;
  content: string;
  hasUnsaved: boolean;
  onChange: (content: string) => void;
  onSave: () => Promise<void>;
}

const SkillFileEditor: React.FC<SkillFileEditorProps> = (props) => {
  const {
    skillId,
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
        "app/extension/buildSkill",
        { skillId },
      );
      if (!resp.isOk) {
        message.error(
          resp.message ||
            i18n.text("extensions.catalog.customSkills.build.failed"),
        );
        return;
      }
      message.success(
        i18n.text("extensions.catalog.customSkills.build.success"),
      );
      window.dispatchEvent(
        new CustomEvent("skill-built", { detail: { skillId } }),
      );
    } catch (e: unknown) {
      const errorMessage =
        e instanceof Error
          ? e.message
          : i18n.text("extensions.catalog.customSkills.build.failed");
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

  const buildActions = (
    <div className={styles.buildActions}>
      <SkillActiveSwitch skillId={skillId} />
      <Tip
        placement={"bottom"}
        hideArrow
        text={i18n.text("extensions.catalog.customSkills.build.title")}
      >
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
      <ExportDirField variant="bar" extensionType="skill" extensionId={skillId} />
      <div className={styles.body}>
        <If condition={!selectedRelPath || selectedIsDir}>
          <Then>
            <div className={styles.container}>
              <div className={styles.emptyWrap}>
                <Empty description={i18n.text("ai.skill.editor.dir.hint")} />
              </div>
            </div>
          </Then>
          <Else>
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
          </Else>
        </If>
      </div>
    </div>
  );
};

export default SkillFileEditor;
