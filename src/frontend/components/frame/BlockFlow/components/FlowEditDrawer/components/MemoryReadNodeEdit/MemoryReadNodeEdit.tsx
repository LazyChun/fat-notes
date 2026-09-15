import React, { useEffect, useMemo, useRef } from "react";
import styles from "./MemoryReadNodeEdit.less";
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
import { InputNumber, Select } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { fetchAiConf } from "reducers/settings/aiSlice";
import { basic } from "utils";
import QueryTextsEditor from "./components/QueryTextsEditor/QueryTextsEditor";

const MemoryReadNodeEdit = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { memories, loading } = useAppSelector((state) => state.ai);
  const didTryFetchRef = useRef(false);
  const { preNodes, node, onUpdateNode } =
    useFlowNode<LogicFlow.MemoryReadNode>();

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
    const patch: Partial<LogicFlow.MemoryReadNode> & { id: string } = {
      id: node.id,
    };
    let changed = false;

    if (node.memoryId === undefined || node.memoryId === null) {
      patch.memoryId = "";
      changed = true;
    }
    if (node.queryTexts === undefined || node.queryTexts === null) {
      patch.queryTexts = [];
      changed = true;
    }
    if (node.delayAfterAction === undefined || node.delayAfterAction === null) {
      patch.delayAfterAction = 0;
      changed = true;
    }
    if (node.topK === undefined || node.topK === null) {
      patch.topK = 10;
      changed = true;
    }
    if (node.matchThreshold === undefined || node.matchThreshold === null) {
      patch.matchThreshold = 0.5;
      changed = true;
    }

    const requiredOutputs: Array<{ key: string; dataType: string }> = [
      { key: "results", dataType: "arrObject" },
      { key: "content", dataType: "string" },
      { key: "raw", dataType: "object" },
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
      <QueryTextsEditor />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.memoryRead.title")}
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
            style={{ marginBottom: 8 }}
            label={i18n.text(
              "block.flow.node.config.memoryRead.matchThreshold",
            )}
          >
            <InputNumber
              size="small"
              min={0}
              max={1}
              step={0.01}
              value={node.matchThreshold}
              onChange={(value) =>
                onUpdateNode({
                  id: node.id,
                  matchThreshold: typeof value === "number" ? value : 0.5,
                })
              }
              placeholder={i18n.text(
                "block.flow.node.config.memoryRead.matchThreshold.placeholder",
              )}
              style={{ width: "100%" }}
            />
          </FatForm.Item>
          <FatForm.Item
            style={{ marginBottom: 0 }}
            label={i18n.text("block.flow.node.config.memoryRead.topK")}
          >
            <InputNumber
              size="small"
              min={1}
              max={200}
              value={node.topK}
              onChange={(value) =>
                onUpdateNode({
                  id: node.id,
                  topK: typeof value === "number" ? value : 10,
                })
              }
              placeholder={i18n.text(
                "block.flow.node.config.memoryRead.topK.placeholder",
              )}
              style={{ width: "100%" }}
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

export default MemoryReadNodeEdit;
