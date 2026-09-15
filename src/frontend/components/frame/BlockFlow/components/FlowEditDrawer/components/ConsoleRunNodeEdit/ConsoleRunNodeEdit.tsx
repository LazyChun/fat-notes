import React, { useEffect, useMemo } from "react";
import styles from "./ConsoleRunNodeEdit.less";
import {
  ActionsAfterDone,
  BlockLine,
  ErrorHandle,
  FlowCollapse,
  VarsInputs,
  VarsOutputs,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import { FatForm, VarInput } from "components";
import { basic } from "utils";
import { uniqBy } from "lodash";

const ConsoleRunNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node, onUpdateNode } =
    useFlowNode<LogicFlow.ConsoleRunNode>();

  useEffect(() => {
    const patch: Partial<LogicFlow.ConsoleRunNode> & { id: string } = {
      id: node.id,
    };
    let changed = false;

    if (node.command === undefined || node.command === null) {
      patch.command = "";
      changed = true;
    }

    const requiredOutputs: Array<{ key: string; dataType: string }> = [
      { key: "exitCode", dataType: "number" },
      { key: "stdout", dataType: "string" },
      { key: "stderr", dataType: "string" },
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
        items.push({ id: p.id, name: `$${p.name}` });
      });

    preNodes.forEach((n) => {
      const baseOutParams = (n.outParams || []) as LogicFlow.OutParams;
      const extraStartParams =
        n.type === "start" ? ((n.inParams || []) as LogicFlow.InParams) : [];
      const outParams = baseOutParams.concat(extraStartParams);

      outParams.forEach((p) => {
        const key = p.name || p.fieldKey || p.id;
        if (!key) return;
        items.push({ id: `${n.id}.${p.id}`, name: `$${n.id}.${key}` });
      });
    });

    return uniqBy(items, (it) => it.name);
  }, [preNodes, node.inParams]);

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.consoleRun.command")}
      >
        <FatForm className={styles.form}>
          <VarInput
            vars={vars}
            height={120}
            value={node.command || ""}
            onChange={(value) => onUpdateNode({ id: node.id, command: value })}
            placeholder={i18n.text(
              "block.flow.node.config.consoleRun.command.placeholder",
            )}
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

export default ConsoleRunNodeEdit;
