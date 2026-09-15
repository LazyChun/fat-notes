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
import { If, Else, Then, When } from "react-if";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { PublishButton } from "../../../";
import {
  fetchLatestSkillVersionBySkillId,
  setLatestSkillVersion,
} from "reducers/extension/skillSlice";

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

interface SkillDetailInfo {
  name?: string;
  description?: string;
}

const UNPUBLISHED_STATUSES = ["draft", "pending"];

const bumpVersionPatch = (versionText?: string) => {
  const value = String(versionText || "").trim();
  if (!value) return "1.0.0";
  const parts = value.split(".");
  const nums = parts.map((part) => Number(part));
  const isValid = nums.every((num) => Number.isInteger(num) && num >= 0);
  if (!isValid || nums.length === 0) return "1.0.0";
  nums[nums.length - 1] += 1;
  return nums.join(".");
};

const SkillFileEditor: React.FC<SkillFileEditorProps> = (props) => {
  const {
    skillId,
    localSkillName,
    localSkillDescription,
    loading,
    selectedRelPath,
    selectedIsDir,
    content,
    hasUnsaved,
    onChange,
    onSave,
  } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const isLoggedIn = useAppSelector((state) => state.auth.isLoggedIn);
  const [building, setBuilding] = useState(false);
  const latestSkillVersion = useAppSelector((state) => {
    const currentSkillId = String(skillId || "").trim();
    if (!currentSkillId) return null;
    return state.skill.latestVersionBySkillId[currentSkillId] || null;
  });
  const [currentSkillInfo, setCurrentSkillInfo] =
    useState<SkillDetailInfo | null>(null);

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
  const [isBuilt, setIsBuilt] = useState(false);

  const fetchCurrentSkillInfo = async () => {
    if (!isLoggedIn || !skillId) {
      setCurrentSkillInfo(null);
      return;
    }
    try {
      const resp = await $.get<SkillDetailInfo>(`/auth/skills/${skillId}`);
      if (!resp.isOk || !resp.data) {
        setCurrentSkillInfo(null);
        return;
      }
      setCurrentSkillInfo(resp.data);
    } catch (e) {
      setCurrentSkillInfo(null);
    }
  };

  useEffect(() => {
    setPreviewMode(false);
  }, [selectedRelPath]);

  useEffect(() => {
    void fetchCurrentSkillInfo();
  }, [isLoggedIn, skillId]);

  useEffect(() => {
    if (!skillId) return;
    const fetchStatus = async () => {
      try {
        const resp = await $.get<{ isBuilt: boolean; active: boolean }>(
          `app/extension/getSkillBuildStatus/${skillId}`,
        );
        if (resp.isOk && resp.data) {
          setIsBuilt(resp.data.isBuilt);
        }
      } catch (e) {
        console.error("Failed to fetch skill build status", e);
      }
    };

    fetchStatus();

    const handleSkillBuilt = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail?.skillId === skillId) {
        fetchStatus();
      }
    };

    window.addEventListener("skill-built", handleSkillBuilt);
    return () => {
      window.removeEventListener("skill-built", handleSkillBuilt);
    };
  }, [skillId]);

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

  console.log("lastVersion===================>>>>>>", latestSkillVersion);

  const latestStatus = String(latestSkillVersion?.status || "").toLowerCase();
  const isLatestUnpublished = UNPUBLISHED_STATUSES.includes(latestStatus);
  const hasPublishedVersion = !!latestSkillVersion && !isLatestUnpublished;
  const publishButtonDisabled = !isBuilt;
  const publishInitialValues = {
    name: String(
      localSkillName || currentSkillInfo?.name || latestSkillVersion?.skill?.name || "",
    ).trim(),
    version: hasPublishedVersion
      ? bumpVersionPatch(
          latestSkillVersion?.sem_ver || latestSkillVersion?.version,
        )
      : "1.0.0",
    slug: String(latestSkillVersion?.skill?.slug || "").trim(),
    description: String(
      localSkillDescription ||
        currentSkillInfo?.description ||
        latestSkillVersion?.skill?.description ||
        "",
    ).trim(),
    category: String(latestSkillVersion?.skill?.category || "").trim(),
    release_notes: String(latestSkillVersion?.release_notes || "").trim(),
  };
  const publishInitialVersion = String(publishInitialValues.version || "1.0.0");
  const publishLastVersion: Extension.Version | undefined = latestSkillVersion
    ? {
        id: String(latestSkillVersion.id || "").trim(),
        extension_id: String(latestSkillVersion.skill_id || "").trim(),
        version: String(
          latestSkillVersion.sem_ver || latestSkillVersion.version || "",
        ).trim(),
        status: String(latestSkillVersion.status || "").trim(),
        release_notes: String(latestSkillVersion.release_notes || "").trim(),
        extension: {
          id: String(latestSkillVersion.skill?.id || "").trim(),
          name: String(latestSkillVersion.skill?.name || "").trim(),
          description: String(
            latestSkillVersion.skill?.description || "",
          ).trim(),
          short_desc: "",
          creatorId: "",
          status: "",
          type: "skill",
          updatedAt: "",
          custom_tags: [],
        },
      }
    : undefined;

  const buildActions = (
    <div className={styles.buildActions}>
      <SkillActiveSwitch skillId={skillId} />
      {isLoggedIn && isBuilt ? (
        isLatestUnpublished ? (
          <Button type="primary" size="small" disabled={true}>
            {i18n.text("extensions.catalog.customSkills.status.pending")}
          </Button>
        ) : (
          <PublishButton
            type="primary"
            size="small"
            disabled={publishButtonDisabled}
            extensionId={skillId}
            extensionName={publishInitialValues.name}
            extensionDescription={publishInitialValues.description}
            lastExtensionVersion={publishLastVersion}
            initialVersion={publishInitialVersion}
            initialValues={{
              type: "skill",
              visibility: "public",
              status: "pending",
              release_type: hasPublishedVersion ? "patch" : "minor",
              changelog: String(publishInitialValues.release_notes || "").trim(),
            }}
            onSuccess={() => {
              if (latestSkillVersion) {
                dispatch(
                  setLatestSkillVersion({
                    skillId,
                    latestSkillVersion: {
                      ...latestSkillVersion,
                      status: "pending",
                    },
                  }),
                );
              }
              void dispatch(fetchLatestSkillVersionBySkillId({ skillId }));
            }}
          />
        )
      ) : null}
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
