import React, { useContext, useEffect, useMemo } from "react";
import { Alert, Button, Input, message } from "antd";
import { useSafeState } from "ahooks";
import { FatModal } from "components";
import { useDbs, useI18n } from "hooks";
import { useAppSelector } from "reducers/store";
import requests from "@/utils/requests";
import {
  applyGeneratedQuery,
  buildQueryAiCurrent,
  buildQueryAiPreview,
  buildQueryAiTables,
  queryAiMode,
  GeneratedQueryConfig,
} from "@/utils/queryAi";
import ModelSelect from "@/components/frame/BlockFlow/components/FlowEditDrawer/components/base/ModelSelect/ModelSelect";
import { QueryContext } from "../../../../../query";
import styles from "./QueryAiGenerateModal.less";

interface QueryAiGenerateModalProps {
  open: boolean;
  onClose: () => void;
}

const normalizeGenerated = (data: GeneratedQueryConfig): GeneratedQueryConfig => {
  return {
    summary: data.summary || "",
    warnings: data.warnings || [],
    mode: data.mode,
    dsTableId: data.dsTableId,
    queryType: data.queryType,
    interval: data.interval,
    intervalUnit: data.intervalUnit,
    filters: data.filters || [],
    funcs: (data.funcs || []).map((item) => ({
      ...item,
      dimensionIds: item.dimensionIds || [],
    })),
    table: data.table
      ? {
          ...data.table,
          groups: data.table.groups || [],
          orderBy: data.table.orderBy || [],
        }
      : undefined,
    expression: data.expression
      ? {
          ...data.expression,
          conditions: data.expression.conditions || [],
        }
      : undefined,
  };
};

const QueryAiGenerateModal = (props: QueryAiGenerateModalProps) => {
  const { open, onClose } = props;
  const i18n = useI18n();
  const { query, updateQuery, setOpen, item } = useContext(QueryContext);
  const { dsItems, dbItems } = useDbs();
  const models = useAppSelector((state) => state.ai.models);
  const [prompt, setPrompt] = useSafeState("");
  const [modelId, setModelId] = useSafeState("");
  const [loading, setLoading] = useSafeState(false);
  const [error, setError] = useSafeState("");
  const [generated, setGenerated] = useSafeState<GeneratedQueryConfig | undefined>(
    undefined,
  );

  const mode = queryAiMode(query);
  const dsItem = dsItems.find((source) => source.id === query.dbSource);
  const tables = useMemo(() => {
    const dbItem = dbItems.find((item) => item.id === dsItem?.dbId);
    return buildQueryAiTables(dsItem, dbItem);
  }, [dbItems, dsItem]);
  const needSource = mode !== "expression" && !query.dbSource;
  const preview = useMemo(() => {
    if (!generated) {
      return [];
    }
    return buildQueryAiPreview(generated, tables, i18n.text);
  }, [generated, i18n.locale, tables]);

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
      setError(i18n.text("query.ai.needPrompt"));
      return;
    }
    if (needSource) {
      setError(i18n.text("query.ai.needSource"));
      return;
    }
    if (!modelId && models.length === 0) {
      setError(i18n.text("query.ai.noModel"));
      return;
    }
    setLoading(true);
    setError("");
    const siblings = (item?.reqParams?.queries || [])
      .filter((sibling) => sibling.id !== query.id && sibling.refId)
      .map((sibling) => ({ id: sibling.id, refId: sibling.refId }));
    try {
      const resp = await requests.post<GeneratedQueryConfig>(
        "/app/query/generateByAi",
        {
          prompt: text,
          modelId,
          mode,
          currentDsTableId: query.dataConfig?.dsTableId,
          tables,
          siblings,
          current: buildQueryAiCurrent(query),
        },
      );
      if (!resp.isOk || !resp.data) {
        setError(resp.message || i18n.text("query.ai.needPrompt"));
        return;
      }
      setGenerated(normalizeGenerated(resp.data));
    } catch (err) {
      const messageText = err instanceof Error ? err.message : "";
      setError(messageText || i18n.text("query.ai.needPrompt"));
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (!generated) {
      return;
    }
    updateQuery(applyGeneratedQuery(query, generated));
    setOpen(true);
    message.success(i18n.text("query.ai.applied"));
    onClose();
  };

  return (
    <FatModal
      open={open}
      title={i18n.text("query.ai.title")}
      width={640}
      onCancel={onClose}
      destroyOnClose
      footer={
        <div className={styles.footer}>
          <Button size="small" onClick={onClose}>
            {i18n.text("common.cancel")}
          </Button>
          <Button size="small" loading={loading} onClick={handleGenerate}>
            {i18n.text("query.ai.generate.action")}
          </Button>
          <Button
            size="small"
            type="primary"
            disabled={!generated || loading}
            onClick={handleApply}
          >
            {i18n.text("query.ai.apply")}
          </Button>
        </div>
      }
    >
      <div className={styles.body}>
        <div className={styles.meta}>
          <span>
            {i18n.text("query.ai.mode")}：{i18n.text(`query.ai.mode.${mode}`)}
          </span>
          {dsItem ? (
            <span>
              {i18n.text("query.ai.datasource")}：{dsItem.name}
            </span>
          ) : null}
        </div>
        <div className={styles.hint}>{i18n.text("query.ai.hint")}</div>
        {needSource ? (
          <Alert type="warning" showIcon message={i18n.text("query.ai.needSource")} />
        ) : null}
        <ModelSelect value={modelId} onChange={setModelId} />
        <Input.TextArea
          value={prompt}
          rows={4}
          placeholder={i18n.text(`query.ai.placeholder.${mode}`)}
          onChange={(event) => setPrompt(event.target.value)}
        />
        {error ? <Alert type="error" showIcon message={error} /> : null}
        {generated ? (
          <div className={styles.preview}>
            {preview.map((line) => (
              <div className={styles.line} key={line.label}>
                <div className={styles.label}>{line.label}</div>
                <div>{line.text}</div>
              </div>
            ))}
            {(generated.warnings || []).map((warning) => (
              <Alert
                key={warning}
                style={{ marginTop: 8 }}
                type="warning"
                showIcon
                message={warning}
              />
            ))}
          </div>
        ) : (
          <div className={styles.hint}>{i18n.text("query.ai.empty")}</div>
        )}
      </div>
    </FatModal>
  );
};

export default QueryAiGenerateModal;
