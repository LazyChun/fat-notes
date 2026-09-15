import React, { useEffect, useMemo } from "react";
import styles from "./LLMNodeEdit.less";
import {
  ActionsAfterDone,
  BlockLine,
  ErrorHandle,
  FlowCollapse,
  ModelSelect,
  VarsInputs,
  VarsOutputs,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";
import { basic } from "utils";
import { uniqBy } from "lodash";
import { ImageVarsSelect, PromptInput } from "./components";

const LLMNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node, onUpdateNode } = useFlowNode<LogicFlow.LLMNode>();

  useEffect(() => {
    const patch: Partial<LogicFlow.LLMNode> & { id: string } = { id: node.id };
    let changed = false;

    if (node.contextText === undefined || node.contextText === null) {
      patch.contextText = "";
      changed = true;
    }
    if (node.sysPrompt === undefined || node.sysPrompt === null) {
      patch.sysPrompt = "";
      changed = true;
    }
    if (node.userPrompt === undefined || node.userPrompt === null) {
      patch.userPrompt = "";
      changed = true;
    }
    if (node.imgVars === undefined || node.imgVars === null) {
      patch.imgVars = [];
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

  const varOptions = useMemo(() => {
    return vars.map((v) => ({
      label: v.name.startsWith("$") ? v.name : `$${v.name}`,
      value: v.name.startsWith("$") ? v.name : `$${v.name}`,
    }));
  }, [vars]);

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.llm.title")}
      >
        <FatForm className={styles.form}>
          <ModelSelect
            value={node.modelId || ""}
            onChange={(value) => onUpdateNode({ id: node.id, modelId: value })}
          />
          <PromptInput
            kind="sys"
            value={node.sysPrompt || ""}
            vars={vars}
            onChange={(value) =>
              onUpdateNode({ id: node.id, sysPrompt: value })
            }
          />
          <PromptInput
            kind="user"
            value={node.userPrompt || ""}
            vars={vars}
            onChange={(value) =>
              onUpdateNode({ id: node.id, userPrompt: value })
            }
          />
          <PromptInput
            kind="context"
            value={node.contextText || ""}
            vars={vars}
            onChange={(value) =>
              onUpdateNode({ id: node.id, contextText: value })
            }
          />
          <ImageVarsSelect
            value={node.imgVars || []}
            options={varOptions}
            onChange={(value) => onUpdateNode({ id: node.id, imgVars: value })}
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

export default LLMNodeEdit;
