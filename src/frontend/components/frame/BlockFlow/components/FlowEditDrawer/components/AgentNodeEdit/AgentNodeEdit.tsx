import React, { useEffect, useMemo, useRef } from "react";
import styles from "./AgentNodeEdit.less";
import {
  ActionsAfterDone,
  BlockLine,
  ErrorHandle,
  FlowCollapse,
  ModelSelect,
  VarsInputs,
  VarsOutputs,
} from "../base";
import { FatForm, VarInput } from "components";
import { useFlowNode, useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { fetchAiConf } from "reducers/settings/aiSlice";
import { InputNumber, Select } from "antd";
import { basic } from "utils";
import { uniqBy } from "lodash";
import { SkillsEditor } from "../LLMNodeEdit/components";

const AgentNodeEdit = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { agentStrategies, loading } = useAppSelector((state) => state.ai);
  const didTryFetchRef = useRef(false);

  const { preNodes, node, onUpdateNode } = useFlowNode<LogicFlow.AgentNode>();

  useEffect(() => {
    if (agentStrategies.length > 0) return;
    if (loading) return;
    if (didTryFetchRef.current) return;
    didTryFetchRef.current = true;
    dispatch(fetchAiConf());
  }, [agentStrategies.length, dispatch, loading]);

  useEffect(() => {
    const patch: Partial<LogicFlow.AgentNode> & { id: string } = {
      id: node.id,
    };
    let changed = false;

    if (node.agentId === undefined || node.agentId === null) {
      patch.agentId = "";
      changed = true;
    }
    if (node.modelId === undefined || node.modelId === null) {
      patch.modelId = "";
      changed = true;
    }
    if (node.contextText === undefined || node.contextText === null) {
      patch.contextText = "";
      changed = true;
    }
    if (node.instruction === undefined || node.instruction === null) {
      patch.instruction = "";
      changed = true;
    }
    if (node.queryText === undefined || node.queryText === null) {
      patch.queryText = "";
      changed = true;
    }
    if (node.skills === undefined || node.skills === null) {
      patch.skills = [];
      changed = true;
    }
    if (node.maxIterations === undefined || node.maxIterations === null) {
      patch.maxIterations = 10;
      changed = true;
    }
    if (node.delayAfterAction === undefined || node.delayAfterAction === null) {
      patch.delayAfterAction = 0;
      changed = true;
    }

    const requiredOutputs: Array<{ key: string; dataType: string }> = [
      { key: "content", dataType: "string" },
      { key: "raw", dataType: "object" },
      { key: "usage", dataType: "object" },
      { key: "model", dataType: "string" },
      { key: "iterations", dataType: "number" },
      { key: "steps", dataType: "arrObject" },
    ];

    const outParams = (node.outParams || []).map((p) => {
      let next = p;
      if (p.dataType === "array") {
        next = { ...next, dataType: "arrObject" };
        changed = true;
      }
      if (next.path && next.path.length > 0) return next;
      changed = true;
      return { ...next, path: [next.id] };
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

  const vars = useMemo(() => {
    const items: Array<{ id: string; name: string }> = [];

    (node.inParams || [])
      .filter((p) => !!p.name)
      .forEach((p) => {
        items.push({ id: p.id, name: `${p.name}` });
      });

    preNodes.forEach((n) => {
      const baseOutParams = (n.outParams || []) as LogicFlow.OutParams;
      const extraStartParams =
        n.type === "start" ? ((n.inParams || []) as LogicFlow.InParams) : [];
      const outParams = baseOutParams.concat(extraStartParams);

      outParams.forEach((p) => {
        const key = p.name || p.fieldKey || p.id;
        if (!key) return;
        items.push({ id: `${n.id}.${p.id}`, name: `${n.id}.${key}` });
      });
    });

    return uniqBy(items, (it) => it.name);
  }, [preNodes, node.inParams]);

  const strategyOptions = useMemo(() => {
    return agentStrategies.map((s) => ({
      label: s.name || s.id,
      value: s.id,
    }));
  }, [agentStrategies]);

  const defaultAgentId = useMemo(() => {
    const first = agentStrategies[0];
    return first?.id || "";
  }, [agentStrategies]);

  useEffect(() => {
    if (!defaultAgentId) return;
    const currentValue = node.agentId || "";
    const exists =
      currentValue !== "" && agentStrategies.some((s) => s.id === currentValue);

    if ((!currentValue || !exists) && defaultAgentId !== currentValue) {
      onUpdateNode({ id: node.id, agentId: defaultAgentId });
    }
  }, [agentStrategies, defaultAgentId, node.agentId, node.id, onUpdateNode]);

  const handleAddSkill = (skill: Omit<LogicFlow.AgentSkill, "id">) => {
    const next = (node.skills || []).concat({ id: basic.uuid(), ...skill });
    onUpdateNode({ id: node.id, skills: next });
  };

  const handleRemoveSkill = (skillId: string) => {
    const next = (node.skills || []).filter((s) => s.id !== skillId);
    onUpdateNode({ id: node.id, skills: next });
  };

  const handleUpdateSkill = (
    skillId: string,
    patch: Partial<LogicFlow.AgentSkill>,
  ) => {
    const next = (node.skills || []).map((s) =>
      s.id === skillId ? { ...s, ...patch } : s,
    );
    onUpdateNode({ id: node.id, skills: next });
  };

  const maxIterationsValue = useMemo(() => {
    const raw = Number(node.maxIterations ?? 10);
    if (!Number.isFinite(raw)) return 10;
    return Math.max(1, Math.min(Math.trunc(raw), 50));
  }, [node.maxIterations]);

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.agent.title")}
      >
        <FatForm className={styles.form}>
          <FatForm.Item
            style={{ marginBottom: 8 }}
            label={i18n.text("block.flow.node.config.agent.agentId")}
          >
            <Select
              size="small"
              value={node.agentId || undefined}
              options={strategyOptions}
              onChange={(value) =>
                onUpdateNode({ id: node.id, agentId: value })
              }
              placeholder={i18n.text(
                "block.flow.node.config.agent.agentId.placeholder",
              )}
            />
          </FatForm.Item>

          <ModelSelect
            value={node.modelId || ""}
            onChange={(value) => onUpdateNode({ id: node.id, modelId: value })}
          />

          <FatForm.Item
            label={i18n.text("block.flow.node.config.agent.instruction")}
            style={{ marginBottom: 8 }}
          >
            <VarInput
              vars={vars}
              height={120}
              value={node.instruction || ""}
              onChange={(value) =>
                onUpdateNode({ id: node.id, instruction: value })
              }
              placeholder={i18n.text("common.var.placeholder")}
            />
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.config.agent.contextText")}
            style={{ marginBottom: 8 }}
          >
            <VarInput
              vars={vars}
              height={100}
              value={node.contextText || ""}
              onChange={(value) =>
                onUpdateNode({ id: node.id, contextText: value })
              }
              placeholder={i18n.text("common.var.placeholder")}
            />
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.config.agent.queryText")}
            style={{ marginBottom: 8 }}
          >
            <VarInput
              vars={vars}
              height={120}
              value={node.queryText || ""}
              onChange={(value) =>
                onUpdateNode({ id: node.id, queryText: value })
              }
              placeholder={i18n.text("common.var.placeholder")}
            />
          </FatForm.Item>

          <SkillsEditor
            skills={node.skills || []}
            onAdd={handleAddSkill}
            onRemove={handleRemoveSkill}
            onUpdate={handleUpdateSkill}
          />

          <FatForm.Item
            style={{ marginBottom: 0 }}
            label={i18n.text("block.flow.node.config.agent.maxIterations")}
          >
            <InputNumber
              size="small"
              style={{ width: "100%" }}
              min={1}
              max={50}
              precision={0}
              value={maxIterationsValue}
              onChange={(value) => {
                const n = typeof value === "number" ? value : 10;
                onUpdateNode({
                  id: node.id,
                  maxIterations: Math.max(1, Math.min(Math.trunc(n), 50)),
                });
              }}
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

export default AgentNodeEdit;
