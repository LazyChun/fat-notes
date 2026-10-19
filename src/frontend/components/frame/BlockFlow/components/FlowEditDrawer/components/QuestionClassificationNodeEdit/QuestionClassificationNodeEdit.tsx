import React, { useEffect, useMemo } from "react";
import styles from "./QuestionClassificationNodeEdit.less";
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
import { Collapse } from "antd";
import { ConditionsEditor, PromptInput } from "./components";

const QuestionClassificationNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node, onUpdateNode } =
    useFlowNode<LogicFlow.QuestionClassificationNode>();

  useEffect(() => {
    const patch: Partial<LogicFlow.QuestionClassificationNode> & {
      id: string;
    } = { id: node.id };
    let changed = false;

    if (node.questionText === undefined || node.questionText === null) {
      patch.questionText = "";
      changed = true;
    }
    if (node.instruction === undefined || node.instruction === null) {
      patch.instruction = "";
      changed = true;
    }
    if (node.conditions === undefined || node.conditions === null) {
      patch.conditions = [];
      changed = true;
    }
    if (node.delayAfterAction === undefined || node.delayAfterAction === null) {
      patch.delayAfterAction = 0;
      changed = true;
    }

    const requiredOutputs: Array<{ key: string; dataType: string }> = [
      { key: "hit", dataType: "boolean" },
      { key: "hitId", dataType: "string" },
      { key: "hitName", dataType: "string" },
      { key: "confidence", dataType: "number" },
      { key: "reason", dataType: "string" },
      { key: "matches", dataType: "object" },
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

  const conditions = node.conditions || [];

  const handleUpdateCondition = (
    condId: string,
    patch: Partial<LogicFlow.QuestionClassificationCondition>,
  ) => {
    const nextConditions = conditions.map((c) =>
      c.id === condId ? { ...c, ...patch } : c,
    );
    onUpdateNode({ id: node.id, conditions: nextConditions });
  };

  const handleAddCondition = () => {
    const defaultName = i18n.text(
      "block.flow.node.config.questionClassification.condition.defaultName",
      { index: `${conditions.length + 1}` },
    );
    const nextConditions = conditions.concat({
      id: basic.uuid(),
      name: defaultName,
      conditionText: "",
    });
    onUpdateNode({ id: node.id, conditions: nextConditions });
  };

  const handleRemoveCondition = (condId: string) => {
    onUpdateNode({
      id: node.id,
      conditions: conditions.filter((c) => c.id !== condId),
    });
  };

  const handleDuplicateCondition = (condId: string) => {
    const cond = conditions.find((c) => c.id === condId);
    if (!cond) return;
    const copySuffix = i18n.text(
      "block.flow.node.config.questionClassification.condition.copySuffix",
    );
    const nextConditions = [...conditions];
    const index = conditions.findIndex((c) => c.id === condId);
    nextConditions.splice(index + 1, 0, {
      ...cond,
      id: basic.uuid(),
      name: `${cond.name} ${copySuffix}`,
    });
    onUpdateNode({ id: node.id, conditions: nextConditions });
  };

  const handleReorderConditions = (
    nextConditions: LogicFlow.QuestionClassificationCondition[],
  ) => {
    onUpdateNode({ id: node.id, conditions: nextConditions });
  };

  const flowTitle = i18n.text(
    "block.flow.node.config.questionClassification.title",
  );
  const questionLabel = i18n.text(
    "block.flow.node.config.questionClassification.questionText",
  );
  const questionPlaceholder = i18n.text(
    "block.flow.node.config.questionClassification.questionText.placeholder",
  );
  const advancedLabel = i18n.text(
    "block.flow.node.config.questionClassification.advanced",
  );
  const instructionLabel = i18n.text(
    "block.flow.node.config.questionClassification.instruction",
  );
  const instructionPlaceholder = i18n.text(
    "block.flow.node.config.questionClassification.instruction.placeholder",
  );

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse defaultExpand={true} title={flowTitle}>
        <FatForm className={styles.form}>
          <ModelSelect
            value={node.modelId || ""}
            onChange={(value) => onUpdateNode({ id: node.id, modelId: value })}
          />
          <PromptInput
            label={questionLabel}
            value={node.questionText || ""}
            vars={vars}
            onChange={(value) =>
              onUpdateNode({ id: node.id, questionText: value })
            }
            placeholder={questionPlaceholder}
          />

          <ConditionsEditor
            conditions={conditions}
            vars={vars}
            onAdd={handleAddCondition}
            onRemove={handleRemoveCondition}
            onUpdate={handleUpdateCondition}
            onDuplicate={handleDuplicateCondition}
            onReorder={handleReorderConditions}
          />

          <Collapse ghost expandIconPlacement="end">
            <Collapse.Panel header={advancedLabel} key="1">
              <PromptInput
                label={instructionLabel}
                value={node.instruction || ""}
                vars={vars}
                onChange={(value) =>
                  onUpdateNode({ id: node.id, instruction: value })
                }
                placeholder={instructionPlaceholder}
                height={120}
              />
            </Collapse.Panel>
          </Collapse>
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
        showErrorOutput={true}
      />
      <BlockLine />
      <ErrorHandle />
    </div>
  );
};

export default QuestionClassificationNodeEdit;
