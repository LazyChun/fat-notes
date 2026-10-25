import React, { useEffect, useMemo } from "react";
import { Alert, Button, Input, message } from "antd";
import { useSafeState } from "ahooks";
import { FatModal } from "components";
import { useI18n } from "hooks";
import { useAppSelector } from "reducers/store";
import requests from "@/utils/requests";
import ModelSelect from "@/components/frame/BlockFlow/components/FlowEditDrawer/components/base/ModelSelect/ModelSelect";
import styles from "./CodeAiGenerateModal.less";

interface CodeParamHint {
  name: string;
  dataType: string;
  description: string;
}

interface GeneratedCode {
  summary?: string;
  code: string;
  warnings?: string[];
  codeType: string;
}

interface CodeAiGenerateModalProps {
  open: boolean;
  onClose: () => void;
  codeType: string;
  code: string;
  node: LogicFlow.CodeNode;
  onApply: (code: string) => void;
}

const toHints = (
  params: Array<{
    name?: string;
    fieldKey?: string;
    dataType?: string;
    description?: string;
    parentId?: string;
  }> = [],
  topLevelOnly = false,
): CodeParamHint[] => {
  return params
    .filter(
      (item) =>
        (item.fieldKey || item.name) && (!topLevelOnly || !item.parentId),
    )
    .map((item) => ({
      name: item.fieldKey || item.name || "",
      dataType: item.dataType || "",
      description: item.description || "",
    }));
};

const CodeAiGenerateModal = (props: CodeAiGenerateModalProps) => {
  const { open, onClose, codeType, code, node, onApply } = props;
  const i18n = useI18n();
  const models = useAppSelector((state) => state.ai.models);
  const [prompt, setPrompt] = useSafeState("");
  const [modelId, setModelId] = useSafeState("");
  const [loading, setLoading] = useSafeState(false);
  const [error, setError] = useSafeState("");
  const [generated, setGenerated] = useSafeState<GeneratedCode | undefined>(
    undefined,
  );

  const inParams = useMemo(
    () => toHints(node.inParams || []),
    [node.inParams],
  );
  const outParams = useMemo(
    () => toHints(node.outParams || [], true),
    [node.outParams],
  );
  const inputText = inParams.map((item) => item.name).join("、");
  const languageLabel = codeType === "python" ? "Python" : "JavaScript";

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
    const requestedType = codeType === "python" ? "python" : "javascript";
    try {
      const resp = await requests.post<Omit<GeneratedCode, "codeType">>(
        "/app/flow/generateCodeByAi",
        {
          prompt: text,
          modelId,
          codeType: requestedType,
          code,
          inParams,
          outParams,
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
        codeType: requestedType,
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
    const currentType = codeType === "python" ? "python" : "javascript";
    if (generated.codeType !== currentType) {
      setError(i18n.text("flow.code.ai.langChanged"));
      return;
    }
    onApply(generated.code);
    message.success(i18n.text("flow.code.ai.applied"));
    onClose();
  };

  return (
    <FatModal
      open={open}
      title={i18n.text("flow.code.ai.title")}
      width={720}
      zIndex={2000}
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div className={styles.footer}>
          <Button size="small" onClick={onClose}>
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
      <div className={styles.body}>
        <div className={styles.meta}>
          <span>
            {i18n.text("flow.code.ai.language")}：{languageLabel}
          </span>
          <span>
            {i18n.text("flow.code.ai.inputs")}：
            {inputText || i18n.text("flow.code.ai.none")}
          </span>
        </div>
        <div className={styles.hint}>{i18n.text("flow.code.ai.hint")}</div>
        <ModelSelect value={modelId} onChange={setModelId} />
        <Input.TextArea
          value={prompt}
          rows={4}
          placeholder={i18n.text("flow.code.ai.placeholder")}
          onChange={(event) => setPrompt(event.target.value)}
        />
        {error ? <Alert type="error" showIcon title={error} /> : null}
        {generated ? (
          <div className={styles.preview}>
            {generated.summary ? (
              <div className={styles.summary}>
                <span className={styles.label}>
                  {i18n.text("flow.code.ai.summary")}：
                </span>
                {generated.summary}
              </div>
            ) : null}
            <pre className={styles.code}>{generated.code}</pre>
            {(generated.warnings || []).map((warning) => (
              <Alert key={warning} type="warning" showIcon title={warning} />
            ))}
          </div>
        ) : (
          <div className={styles.hint}>{i18n.text("flow.code.ai.empty")}</div>
        )}
      </div>
    </FatModal>
  );
};

export default CodeAiGenerateModal;
