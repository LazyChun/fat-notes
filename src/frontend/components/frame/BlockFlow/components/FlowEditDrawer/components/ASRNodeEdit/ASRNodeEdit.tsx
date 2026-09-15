import React, { useEffect, useMemo, useRef } from "react";
import styles from "./ASRNodeEdit.less";
import {
  ActionsAfterDone,
  BlockLine,
  ErrorHandle,
  FlowCollapse,
  VarsInputs,
  VarsOutputs,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import { FatForm, FatJsonEditor, VarInput } from "components";
import { Select } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { fetchAiConf } from "reducers/settings/aiSlice";
import { basic } from "utils";
import { uniqBy } from "lodash";

const ASRNodeEdit = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { asrs, loading } = useAppSelector((state) => state.ai);
  const didTryFetchRef = useRef(false);
  const { preNodes, node, onUpdateNode } = useFlowNode<LogicFlow.ASRNode>();

  useEffect(() => {
    if (asrs.length > 0) return;
    if (loading) return;
    if (didTryFetchRef.current) return;
    didTryFetchRef.current = true;
    dispatch(fetchAiConf());
  }, [dispatch, asrs.length, loading]);

  const asrOptions = useMemo(() => {
    return asrs.map((item) => ({
      label: item.name || item.id,
      value: item.id,
      isDefault: item.isDefault,
    }));
  }, [asrs]);

  const defaultAsr = asrOptions.find((it) => it.isDefault);

  const vars = useMemo(() => {
    const items: Array<{ id: string; name: string; dataType: string }> = [];

    (node.inParams || [])
      .filter((p) => !!p.name)
      .forEach((p) => {
        items.push({ id: p.id, name: `${p.name}`, dataType: p.dataType });
      });

    preNodes.forEach((n) => {
      const baseOutParams = (n.outParams || []) as LogicFlow.OutParams;
      const extraStartParams =
        n.type === "start" ? ((n.inParams || []) as LogicFlow.InParams) : [];
      const outParams = baseOutParams.concat(extraStartParams);

      outParams.forEach((p) => {
        const key = p.name || p.fieldKey || p.id;
        if (!key) return;
        items.push({
          id: `${n.id}.${p.id}`,
          dataType: p.dataType,
          name: `${n.id}.${key}`,
        });
      });
    });

    return uniqBy(items, (it) => it.name);
  }, [preNodes, node.inParams]);

  useEffect(() => {
    const patch: Partial<LogicFlow.ASRNode> & { id: string } = { id: node.id };
    let changed = false;

    const inParams = (node.inParams || []).filter((p) => {
      // 移除 audioPath / audioOSSPath 从 inParams，因为它们是属性不是入参
      return p.name !== "audioPath" && p.name !== "audioOSSPath";
    });
    if (inParams.length !== (node.inParams || []).length) {
      changed = true;
    }

    if (node.asrId === undefined || node.asrId === null) {
      patch.asrId = "";
      changed = true;
    }
    if (node.audioOSSPath === undefined || node.audioOSSPath === null) {
      patch.audioOSSPath = "";
      changed = true;
    }
    if (node.params === undefined || node.params === null) {
      patch.params = {};
      changed = true;
    }
    if (node.delayAfterAction === undefined || node.delayAfterAction === null) {
      patch.delayAfterAction = 0;
      changed = true;
    }

    const requiredOutputs: Array<{ key: string; dataType: string }> = [
      { key: "success", dataType: "boolean" },
      { key: "raw", dataType: "object" },
      { key: "asrId", dataType: "string" },
      { key: "taskId", dataType: "string" },
      { key: "audioFilePath", dataType: "string" },
      { key: "text", dataType: "string" },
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
      patch.inParams = inParams;
      patch.outParams = outParams;
      onUpdateNode(patch);
    }
  }, [node.id]);

  useEffect(() => {
    if (!node.asrId) {
      onUpdateNode({ id: node.id, asrId: defaultAsr?.value || "" });
    }
  }, [node.asrId, defaultAsr]);

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.asr.title")}
      >
        <FatForm className={styles.form}>
          <FatForm.Item
            style={{ marginBottom: 8 }}
            label={i18n.text("block.flow.node.config.asr.asrEngine")}
            extra={i18n.text("block.flow.node.config.asr.asrEngine.hint")}
          >
            <Select
              size="small"
              value={node.asrId || undefined}
              onChange={(value) =>
                onUpdateNode({ id: node.id, asrId: value || "" })
              }
              allowClear
              options={asrOptions}
              placeholder={i18n.text(
                "block.flow.node.config.asr.asrEngine.placeholder",
              )}
            />
          </FatForm.Item>

          <FatForm.Item
            style={{ marginBottom: 8 }}
            label={i18n.text("block.flow.node.config.asr.audioPath")}
            extra={i18n.text("block.flow.node.config.asr.audioPath.hint")}
          >
            <VarInput
              vars={vars as LogicFlow.VarItem[]}
              height={80}
              value={node.audioOSSPath || ""}
              onChange={(value) =>
                onUpdateNode({ id: node.id, audioOSSPath: value })
              }
              placeholder={i18n.text(
                "block.flow.node.config.asr.audioPath.placeholder",
              )}
            />
          </FatForm.Item>

          <FatForm.Item
            style={{ marginBottom: 8 }}
            label={i18n.text("block.flow.node.config.asr.params")}
            extra={i18n.text("block.flow.node.config.asr.params.hint")}
          >
            <FatJsonEditor
              collapse={true}
              rootName={i18n.text("common.params.in")}
              value={node.params || {}}
              onChange={(json) => onUpdateNode({ id: node.id, params: json })}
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

export default ASRNodeEdit;
