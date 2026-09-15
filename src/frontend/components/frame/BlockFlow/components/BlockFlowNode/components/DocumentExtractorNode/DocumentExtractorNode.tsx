import React, { useEffect, useMemo, useRef } from "react";
import styles from "./DocumentExtractorNode.less";
import { InputTags, OutputTags } from "../base";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { useI18n } from "hooks";
import { fetchAiConf } from "reducers/settings/aiSlice";

interface DocumentExtractorNodeProps {
  node?: LogicFlow.DocumentExtractorNode;
}

const DocumentExtractorNode = (props: DocumentExtractorNodeProps) => {
  const { node } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { ocrs, loading } = useAppSelector((state) => state.ai);
  const didTryFetchRef = useRef(false);

  useEffect(() => {
    if (ocrs.length > 0) return;
    if (loading) return;
    if (didTryFetchRef.current) return;
    didTryFetchRef.current = true;
    dispatch(fetchAiConf());
  }, [dispatch, loading, ocrs.length]);

  const documentPath = useMemo(() => {
    const t = String(node?.documentPath || "").trim();
    return t || "-";
  }, [node?.documentPath]);

  const documentPathTitle = useMemo(() => {
    return documentPath === "-" ? "" : documentPath;
  }, [documentPath]);

  const docPathClassName = useMemo(() => {
    return documentPath === "-"
      ? `${styles.value} ${styles.valueEmpty}`
      : styles.value;
  }, [documentPath]);

  const ocrName = useMemo(() => {
    const ocrId = String(node?.ocrId || "").trim();
    const defaultOcr = ocrs.find((o) => o.isDefault) || ocrs[0];
    if (!ocrId) {
      return defaultOcr?.name || defaultOcr?.id || "-";
    }
    const matched = ocrs.find((o) => o.id === ocrId);
    return matched?.name || matched?.id || ocrId || "-";
  }, [node?.ocrId, ocrs]);

  const ocrTitle = useMemo(() => {
    return ocrName === "-" ? "" : ocrName;
  }, [ocrName]);

  const ocrClassName = useMemo(() => {
    return ocrName === "-"
      ? `${styles.value} ${styles.valueEmpty}`
      : styles.value;
  }, [ocrName]);

  const maxChars = useMemo(() => {
    const raw = (node as unknown as { maxChars?: unknown })?.maxChars;
    if (typeof raw === "number" && Number.isFinite(raw)) return Math.trunc(raw);
    if (typeof raw === "string") {
      const n = Number(raw);
      if (Number.isFinite(n)) return Math.trunc(n);
    }
    return 5000;
  }, [node]);

  const showMaxChars = useMemo(() => {
    return maxChars !== 5000;
  }, [maxChars]);

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.documentExtractor.documentPath")}
        </span>
        <span className={docPathClassName} title={documentPathTitle}>
          {documentPath}
        </span>
      </div>
      {showMaxChars ? (
        <div className={styles.row}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.config.documentExtractor.maxChars")}
          </span>
          <span className={styles.value}>{String(maxChars)}</span>
        </div>
      ) : null}

      <InputTags inParams={node?.inParams} />
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default DocumentExtractorNode;
