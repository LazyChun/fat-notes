import React, { useEffect, useMemo, useRef } from "react";
import styles from "./MemoryWriteNodeEdit.less";
import {
  ActionsAfterDone,
  BlockLine,
  ErrorHandle,
  FlowCollapse,
  VarsInputs,
  VarsOutputs,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import { EasyVarInput, FatForm, VarInput } from "components";
import { Select } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { fetchAiConf } from "reducers/settings/aiSlice";
import { basic } from "utils";

const MemoryWriteNodeEdit = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { memories, loading } = useAppSelector((state) => state.ai);
  const didTryFetchRef = useRef(false);
  const { preNodes, node, onUpdateNode, vars } =
    useFlowNode<LogicFlow.MemoryWriteNode>();

  useEffect(() => {
    if (memories.length > 0) return;
    if (loading) return;
    if (didTryFetchRef.current) return;
    didTryFetchRef.current = true;
    dispatch(fetchAiConf());
  }, [dispatch, loading, memories.length]);

  const memoryOptions = useMemo(() => {
    return memories.map((m) => ({
      label: m.name || m.id,
      value: m.id,
    }));
  }, [memories]);

  useEffect(() => {
    const patch: Partial<LogicFlow.MemoryWriteNode> & { id: string } = {
      id: node.id,
    };
    let changed = false;

    if (node.memoryId === undefined || node.memoryId === null) {
      patch.memoryId = "";
      changed = true;
    }
    if (node.writeText === undefined || node.writeText === null) {
      patch.writeText = "";
      changed = true;
    }
    if (node.delayAfterAction === undefined || node.delayAfterAction === null) {
      patch.delayAfterAction = 0;
      changed = true;
    }

    const inParams = (node.inParams || []).map((p) => ({ ...p }));

    const requiredOutputs: Array<{ key: string; dataType: string }> = [
      { key: "ok", dataType: "boolean" },
      { key: "memoryId", dataType: "string" },
      { key: "storagePath", dataType: "string" },
      { key: "timeUsedMs", dataType: "number" },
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
  }, [node.id]);

  useEffect(() => {
    if (!node.id) return;
    if (node.memoryId) return;
    const defaultMemoryId = memories[0]?.id || "";
    if (!defaultMemoryId) return;
    onUpdateNode({ id: node.id, memoryId: defaultMemoryId });
  }, [memories, node.id, node.memoryId, onUpdateNode]);

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.memoryWrite.title")}
      >
        <FatForm className={styles.form}>
          <FatForm.Item
            style={{ marginBottom: 8 }}
            label={i18n.text("block.flow.node.config.memory.common.memory")}
          >
            <Select
              size="small"
              value={node.memoryId || undefined}
              onChange={(value) =>
                onUpdateNode({ id: node.id, memoryId: value })
              }
              options={memoryOptions}
              placeholder={i18n.text(
                "block.flow.node.config.memory.common.memory.placeholder",
              )}
            />
          </FatForm.Item>
          <FatForm.Item
            style={{ marginBottom: 0 }}
            label={i18n.text("block.flow.node.config.memoryWrite.writeText")}
          >
            <VarInput
              vars={vars}
              height={160}
              value={node.writeText}
              placeholder={i18n.text(
                "block.flow.node.config.memoryWrite.writeText.placeholder",
              )}
              onChange={(value) =>
                onUpdateNode({ id: node.id, writeText: value })
              }
            />
          </FatForm.Item>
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

export default MemoryWriteNodeEdit;
