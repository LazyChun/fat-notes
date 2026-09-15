import React, { useEffect, useMemo, useRef } from "react";
import styles from "./TTSNodeEdit.less";
import {
  ActionsAfterDone,
  BlockLine,
  ErrorHandle,
  FlowCollapse,
  VarsInputs,
  VarsOutputs,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import { EasyVarInput, FatForm, FatJsonEditor, VarInput } from "components";
import { Button, Select, Switch, Tooltip } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { fetchAiConf } from "reducers/settings/aiSlice";
import { basic } from "utils";
import { uniqBy } from "lodash";
import { FolderOpenOutlined } from "@ant-design/icons";

const TTSNodeEdit = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { tts, loading } = useAppSelector((state) => state.ai);
  const didTryFetchRef = useRef(false);
  const { preNodes, node, onUpdateNode } = useFlowNode<LogicFlow.TTSNode>();

  useEffect(() => {
    if (tts.length > 0) return;
    if (loading) return;
    if (didTryFetchRef.current) return;
    didTryFetchRef.current = true;
    dispatch(fetchAiConf());
  }, [dispatch, tts.length, loading]);

  const ttsOptions = useMemo(() => {
    return tts.map((item) => ({
      label: item.name || item.id,
      value: item.id,
      isDefault: item.isDefault,
    }));
  }, [tts]);

  const defaultTts = ttsOptions.find((it) => it.isDefault);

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
    const patch: Partial<LogicFlow.TTSNode> & { id: string } = { id: node.id };
    let changed = false;

    if (node.ttsId === undefined || node.ttsId === null) {
      patch.ttsId = "";
      changed = true;
    }
    if (node.text === undefined || node.text === null) {
      patch.text = "";
      changed = true;
    }
    if (node.params === undefined || node.params === null) {
      patch.params = {};
      changed = true;
    }
    if (node.autoPlay === undefined || node.autoPlay === null) {
      patch.autoPlay = true;
      changed = true;
    }
    if (node.audioPath === undefined || node.audioPath === null) {
      patch.audioPath = "";
      changed = true;
    }
    if (node.audioName === undefined || node.audioName === null) {
      patch.audioName = "";
      changed = true;
    }
    if (node.audioFileType === undefined || node.audioFileType === null) {
      patch.audioFileType = "";
      changed = true;
    }
    if (node.delayAfterAction === undefined || node.delayAfterAction === null) {
      patch.delayAfterAction = 0;
      changed = true;
    }

    const requiredOutputs: Array<{ key: string; dataType: string }> = [
      { key: "success", dataType: "boolean" },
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

  const handleSelectAudioFolder = async () => {
    const winUid = "master";
    try {
      const result = await $.get<{ path?: string }>(`/selectFolder/${winUid}`);
      if (result.isOk && result.data?.path) {
        onUpdateNode({ id: node.id, audioPath: result.data.path });
      }
    } catch (error) {
      console.error("选择文件夹失败:", error);
    }
  };

  // 选中默认的tts引擎
  useEffect(() => {
    if (!node.ttsId) {
      onUpdateNode({ id: node.id, ttsId: defaultTts.value || "" });
    }
  }, [node.ttsId, defaultTts]);

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.tts.title")}
      >
        <FatForm className={styles.form}>
          <FatForm.Item
            style={{ marginBottom: 8 }}
            label={i18n.text("block.flow.node.config.tts.ttsEngine")}
            extra={i18n.text("block.flow.node.config.tts.ttsEngine.hint")}
          >
            <Select
              size="small"
              value={node.ttsId || undefined}
              onChange={(value) =>
                onUpdateNode({ id: node.id, ttsId: value || "" })
              }
              allowClear
              options={ttsOptions}
              placeholder={i18n.text(
                "block.flow.node.config.tts.ttsEngine.placeholder",
              )}
            />
          </FatForm.Item>

          <FatForm.Item
            style={{ marginBottom: 8 }}
            label={i18n.text("block.flow.node.config.tts.text")}
            extra={i18n.text("block.flow.node.config.tts.text.hint")}
          >
            <VarInput
              vars={vars}
              height={120}
              value={node.text || ""}
              onChange={(value) => onUpdateNode({ id: node.id, text: value })}
              placeholder={i18n.text(
                "block.flow.node.config.tts.text.placeholder",
              )}
            />
          </FatForm.Item>

          <FatForm.Item
            style={{ marginBottom: 8 }}
            label={i18n.text("block.flow.node.config.tts.audioPath")}
            extra={i18n.text("block.flow.node.config.tts.audioPath.hint")}
          >
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <div style={{ flex: 1 }}>
                <EasyVarInput
                  vars={vars as LogicFlow.VarItem[]}
                  size="small"
                  value={node.audioPath || ""}
                  onChange={(e) =>
                    onUpdateNode({ id: node.id, audioPath: e.target.value })
                  }
                  placeholder={i18n.text(
                    "block.flow.node.config.tts.audioPath.placeholder",
                  )}
                />
              </div>
              <Tooltip
                title={i18n.text(
                  "block.flow.node.config.tts.audioPath.select",
                )}
              >
                <Button
                  size="small"
                  icon={<FolderOpenOutlined />}
                  onClick={handleSelectAudioFolder}
                />
              </Tooltip>
            </div>
          </FatForm.Item>

          <FatForm.Item
            style={{ marginBottom: 8 }}
            label={i18n.text("block.flow.node.config.tts.audioName")}
            extra={i18n.text("block.flow.node.config.tts.audioName.hint")}
          >
            <EasyVarInput
              vars={vars}
              size="small"
              value={node.audioName || ""}
              onChange={(e) =>
                onUpdateNode({ id: node.id, audioName: e.target.value })
              }
              placeholder={i18n.text(
                "block.flow.node.config.tts.audioName.placeholder",
              )}
            />
          </FatForm.Item>

          <FatForm.Item
            style={{ marginBottom: 8 }}
            label={i18n.text("block.flow.node.config.tts.audioFileType")}
            extra={i18n.text("block.flow.node.config.tts.audioFileType.hint")}
          >
            <EasyVarInput
              vars={vars}
              size="small"
              value={node.audioFileType || ""}
              onChange={(e) =>
                onUpdateNode({ id: node.id, audioFileType: e.target.value })
              }
              placeholder={i18n.text(
                "block.flow.node.config.tts.audioFileType.placeholder",
              )}
            />
          </FatForm.Item>

          <FatForm.Item
            style={{ marginBottom: 8 }}
            label={i18n.text("block.flow.node.config.tts.params")}
            extra={i18n.text("block.flow.node.config.tts.params.hint")}
          >
            <FatJsonEditor
              collapse={true}
              rootName={i18n.text("common.params.in")}
              value={node.params || {}}
              onChange={(json) => onUpdateNode({ id: node.id, params: json })}
            />
          </FatForm.Item>

          <FatForm.Item
            style={{ marginBottom: 0 }}
            label={i18n.text("block.flow.node.config.tts.autoPlay")}
            extra={i18n.text("block.flow.node.config.tts.autoPlay.hint")}
          >
            <Switch
              checked={node.autoPlay !== false}
              onChange={(checked) =>
                onUpdateNode({ id: node.id, autoPlay: checked })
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

export default TTSNodeEdit;
