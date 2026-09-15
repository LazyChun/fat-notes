import React, { useEffect, useMemo } from "react";
import styles from "./DocumentExtractorNodeEdit.less";
import {
  ActionsAfterDone,
  BlockLine,
  ErrorHandle,
  FlowCollapse,
  VarsInputs,
  VarsOutputs,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";
import { basic } from "utils";
import {
  DocumentPathInput,
  FileNameInput,
  MaxCharsInput,
  OcrSelect,
} from "./components";

const DocumentExtractorNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node, onUpdateNode, vars } =
    useFlowNode<LogicFlow.DocumentExtractorNode>();

  useEffect(() => {
    const patch: Partial<LogicFlow.DocumentExtractorNode> & { id: string } = {
      id: node.id,
    };
    let changed = false;

    if (node.documentPath === undefined || node.documentPath === null) {
      patch.documentPath = "";
      changed = true;
    }

    const legacyMaxCharsParam = (node.inParams || []).find(
      (it) => it.name === "maxChars",
    );
    const legacyMaxCharsRaw = legacyMaxCharsParam?.value;
    const legacyMaxCharsNum =
      typeof legacyMaxCharsRaw === "string"
        ? Number(legacyMaxCharsRaw)
        : undefined;

    const rawNodeMaxChars = (node as unknown as { maxChars?: unknown })
      .maxChars;
    if (rawNodeMaxChars === undefined || rawNodeMaxChars === null) {
      patch.maxChars =
        typeof legacyMaxCharsNum === "number" &&
        Number.isFinite(legacyMaxCharsNum)
          ? Math.trunc(legacyMaxCharsNum)
          : 5000;
      changed = true;
    } else if (typeof rawNodeMaxChars === "string") {
      const parsed = Number(rawNodeMaxChars);
      patch.maxChars = Number.isFinite(parsed) ? Math.trunc(parsed) : 5000;
      changed = true;
    }

    if (legacyMaxCharsParam) {
      const nextInParams = (node.inParams || []).filter(
        (p) => p.id !== legacyMaxCharsParam.id,
      );
      patch.inParams = nextInParams;
      changed = true;
    }

    const requiredOutputs: Array<{ key: string; dataType: string }> = [
      { key: "text", dataType: "string" },
      { key: "meta", dataType: "object" },
      { key: "chunks", dataType: "arrObject" },
      { key: "raw", dataType: "object" },
      { key: "time_used(ms)", dataType: "number" },
    ];

    const outParams = (node.outParams || []).map((p) => {
      if (p.path && p.path.length > 0) return p;
      changed = true;
      return { ...p, path: [p.id] };
    });

    const hasKey = (k: string) =>
      outParams.some((p) => p.name === k || p.fieldKey === k);

    const missing = requiredOutputs.filter((r) => !hasKey(r.key));
    if (missing.length > 0) {
      changed = true;
      for (const r of missing) {
        const oid = basic.uuid();
        outParams.push({
          id: oid,
          path: [oid],
          dataType: r.dataType,
          name: r.key,
          fieldKey: r.key,
        });
      }
    }

    if (changed) {
      patch.outParams = outParams;
      onUpdateNode(patch);
    }
  }, [
    node.documentPath,
    node.id,
    node.inParams?.length,
    node.maxChars,
    node.outParams?.length,
    onUpdateNode,
  ]);

  const maxCharsValue = useMemo(() => {
    const raw = (node as unknown as { maxChars?: unknown }).maxChars;
    if (typeof raw === "number") return raw;
    if (typeof raw === "string") {
      const n = Number(raw);
      return Number.isFinite(n) ? n : undefined;
    }
    return undefined;
  }, [node.maxChars]);

  const fileNameValue = useMemo(() => {
    const p = (node.inParams || []).find((it) => it.name === "fileName");
    return typeof p?.value === "string" ? p.value : "";
  }, [node.inParams]);

  const upsertStringInParam = (name: string, value: string) => {
    const inParams = node.inParams || [];
    const existing = inParams.find((p) => p.name === name);
    if (existing) {
      const next = inParams.map((p) =>
        p.id === existing.id ? { ...p, name, dataType: "string", value } : p,
      );
      onUpdateNode({ id: node.id, inParams: next as LogicFlow.InParam[] });
      return;
    }
    onUpdateNode({
      id: node.id,
      inParams: [
        ...inParams,
        { id: basic.uuid(), name, dataType: "string", value },
      ],
    });
  };

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.documentExtractor.title")}
      >
        <FatForm className={styles.form}>
          <DocumentPathInput
            value={node.documentPath || ""}
            vars={vars}
            onChange={(value) =>
              onUpdateNode({ id: node.id, documentPath: value })
            }
          />
          <OcrSelect
            value={node.ocrId || undefined}
            onChange={(value) =>
              onUpdateNode({ id: node.id, ocrId: value || undefined })
            }
          />
          <FileNameInput
            value={fileNameValue}
            vars={vars}
            onChange={(value) =>
              upsertStringInParam("fileName", (value || "").trim())
            }
          />
          <MaxCharsInput
            value={maxCharsValue}
            onChange={(value) => onUpdateNode({ id: node.id, maxChars: value })}
          />
        </FatForm>
      </FlowCollapse>
      <BlockLine />
      <ActionsAfterDone />
      <BlockLine />
      <VarsOutputs
        defaultExpand={true}
        nodeInfo={node}
        editable={false}
        showFieldKey={false}
        createOutParamsByInParams={false}
        showErrorOutput={
          node.errorHandling &&
          node.errorHandling?.exceptionHandling !== "break"
        }
      />
      <BlockLine />
      <ErrorHandle />
    </div>
  );
};

export default DocumentExtractorNodeEdit;
