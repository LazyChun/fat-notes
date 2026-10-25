import React, { useEffect } from "react";
import { Alert, Button, Input, message } from "antd";
import { useSafeState } from "ahooks";
import FatModal from "@/components/common/FatModal/FatModal";
import Tip from "@/components/common/Tip/Tip";
import { useI18n } from "hooks";
import { useAppSelector } from "reducers/store";
import requests from "@/utils/requests";
import ModelSelect from "@/components/frame/BlockFlow/components/FlowEditDrawer/components/base/ModelSelect/ModelSelect";
import styles from "./AiScriptGenerate.less";
import modalStyles from "./AiScriptGenerateModal.less";

export type AiScriptScene = "flow" | "block" | "terminal";

export interface AiScriptParam {
  name: string;
  dataType?: string;
  description?: string;
}

interface GeneratedCode {
  summary?: string;
  code: string;
  warnings?: string[];
  codeType: string;
}

interface AiScriptGenerateProps {
  scene: AiScriptScene;
  codeType: string;
  code: string;
  inputs?: AiScriptParam[];
  outputs?: AiScriptParam[];
  extra?: string;
  disabled?: boolean;
  onApply: (code: string) => void;
}

const LANGUAGE_LABEL: Record<string, string> = {
  javascript: "JavaScript",
  python: "Python",
  powershell: "PowerShell",
  cmd: "CMD",
  bash: "Bash",
};

const sceneKey = (scene: AiScriptScene, name: "title" | "hint" | "placeholder") => {
  if (scene === "flow") {
    return name === "title" ? "flow.code.ai.title" : `flow.code.ai.${name}`;
  }
  return `flow.code.ai.${name}.${scene}`;
};

const AiScriptGenerate = (props: AiScriptGenerateProps) => {
  const {
    scene,
    codeType,
    code,
    inputs = [],
    outputs = [],
    extra = "",
    disabled,
    onApply,
  } = props;
  const i18n = useI18n();
  const models = useAppSelector((state) => state.ai.models);
  const [open, setOpen] = useSafeState(false);
  const [prompt, setPrompt] = useSafeState("");
  const [modelId, setModelId] = useSafeState("");
  const [loading, setLoading] = useSafeState(false);
  const [error, setError] = useSafeState("");
  const [generated, setGenerated] = useSafeState<GeneratedCode | undefined>(
    undefined,
  );
  const language = codeType || (scene === "terminal" ? "powershell" : "javascript");
  const languageLabel = LANGUAGE_LABEL[language] || language;
  const inputText = inputs
    .map((item) => item.name)
    .filter(Boolean)
    .join("、");

  useEffect(() => {
    if (!open) {
      return;
    }
    setPrompt("");
    setError("");
    setGenerated(undefined);
  }, [open]);

  const handleGenerate = async () => {
    const text = prompt.trim();
    if (!text) {
      setError(i18n.text("flow.code.ai.needPrompt"));
      return;
    }
    if (!modelId && models.length === 0) {
      setError(i18n.text("flow.code.ai.noModel"));
      return;
    }
    setLoading(true);
    setError("");
    try {
      const resp = await requests.post<Omit<GeneratedCode, "codeType">>(
        "/app/flow/generateCodeByAi",
        {
          prompt: text,
          modelId,
          scene,
          codeType: language,
          code,
          extra,
          inParams: inputs,
          outParams: outputs,
        },
      );
      if (!resp.isOk || !resp.data?.code) {
        setError(resp.message || i18n.text("flow.code.ai.needPrompt"));
        return;
      }
      setGenerated({
        summary: resp.data.summary || "",
        code: resp.data.code,
        warnings: resp.data.warnings || [],
        codeType: language,
      });
    } catch (err) {
      const messageText = err instanceof Error ? err.message : "";
      setError(messageText || i18n.text("flow.code.ai.needPrompt"));
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (!generated) {
      return;
    }
    if (generated.codeType !== language) {
      setError(i18n.text("flow.code.ai.langChanged"));
      return;
    }
    onApply(generated.code);
    message.success(i18n.text("flow.code.ai.applied"));
    setOpen(false);
  };

  return (
    <div>
      <Tip text={i18n.text("flow.code.ai.generate")}>
        <button
          type="button"
          className={styles.icon}
          disabled={disabled}
          onClick={(event) => {
            event.stopPropagation();
            if (disabled) return;
            setOpen(true);
          }}
        >
          ✦
        </button>
      </Tip>
      <FatModal
        open={open}
        title={i18n.text(sceneKey(scene, "title"))}
        width={720}
        zIndex={2000}
        onCancel={() => setOpen(false)}
        destroyOnHidden
        footer={
          <div className={modalStyles.footer}>
            <Button size="small" onClick={() => setOpen(false)}>
              {i18n.text("common.cancel")}
            </Button>
            <Button size="small" loading={loading} onClick={handleGenerate}>
              {i18n.text("flow.code.ai.action")}
            </Button>
            <Button
              size="small"
              type="primary"
              disabled={!generated || loading}
              onClick={handleApply}
            >
              {i18n.text("flow.code.ai.apply")}
            </Button>
          </div>
        }
      >
        <div className={modalStyles.body}>
          <div className={modalStyles.meta}>
            <span>
              {i18n.text("flow.code.ai.language")}：{languageLabel}
            </span>
            <span>
              {i18n.text("flow.code.ai.inputs")}：
              {inputText || i18n.text("flow.code.ai.none")}
            </span>
          </div>
          <div className={modalStyles.hint}>{i18n.text(sceneKey(scene, "hint"))}</div>
          <ModelSelect value={modelId} onChange={setModelId} />
          <Input.TextArea
            value={prompt}
            rows={4}
            placeholder={i18n.text(sceneKey(scene, "placeholder"))}
            onChange={(event) => setPrompt(event.target.value)}
          />
          {error ? <Alert type="error" showIcon title={error} /> : null}
          {generated ? (
            <div className={modalStyles.preview}>
              {generated.summary ? (
                <div className={modalStyles.summary}>
                  <span className={modalStyles.label}>
                    {i18n.text("flow.code.ai.summary")}：
                  </span>
                  {generated.summary}
                </div>
              ) : null}
              <pre className={modalStyles.code}>{generated.code}</pre>
              {(generated.warnings || []).map((warning) => (
                <Alert key={warning} type="warning" showIcon title={warning} />
              ))}
            </div>
          ) : (
            <div className={modalStyles.hint}>{i18n.text("flow.code.ai.empty")}</div>
          )}
        </div>
      </FatModal>
    </div>
  );
};

export default AiScriptGenerate;
