import React, { useMemo } from "react";
import styles from "./PlayAudioNodeEdit.less";
import {
  VarsInputs,
  BlockLine,
  VarsOutputs,
  ErrorHandle,
  FlowCollapse,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import { FatForm, EasyVarInput } from "components";
import { InputNumber, Slider, Select, Button, Tooltip } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";

const PlayAudioNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node, onUpdateNode, vars } =
    useFlowNode<LogicFlow.PlayAudioNode>();

  const handleSelectAudioFile = async () => {
    const winUid = "master";
    try {
      const result = await $.get<{ path?: string }>(`/selectFile/${winUid}`);
      if (result.isOk && result.data?.path) {
        onUpdateNode({ id: node.id, audioPath: result.data.path });
      }
    } catch (error) {
      console.error("选择文件失败:", error);
    }
  };

  const playSpeedOptions = useMemo(() => {
    return [
      {
        label: i18n.text("block.flow.node.playAudio.playSpeed.option", {
          speed: "0.5x",
        }),
        value: 0.5,
      },
      {
        label: i18n.text("block.flow.node.playAudio.playSpeed.option", {
          speed: "1.0x",
        }),
        value: 1.0,
      },
      {
        label: i18n.text("block.flow.node.playAudio.playSpeed.option", {
          speed: "1.5x",
        }),
        value: 1.5,
      },
      {
        label: i18n.text("block.flow.node.playAudio.playSpeed.option", {
          speed: "2.0x",
        }),
        value: 2.0,
      },
    ];
  }, [i18n.locale]);

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.playAudio.config")}
      >
        <FatForm className={styles.form}>
          <FatForm.Item
            label={i18n.text("block.flow.node.playAudio.audioPath")}
          >
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <div style={{ flex: 1 }}>
                <EasyVarInput
                  vars={vars}
                  size="small"
                  value={node.audioPath || ""}
                  onChange={(e) =>
                    onUpdateNode({ id: node.id, audioPath: e.target.value })
                  }
                  placeholder={i18n.text(
                    "block.flow.node.playAudio.audioPath.placeholder",
                  )}
                />
              </div>
              <Tooltip
                title={i18n.text("block.flow.node.playAudio.audioPath.select")}
              >
                <Button
                  size="small"
                  icon={<FolderOpenOutlined />}
                  onClick={handleSelectAudioFile}
                />
              </Tooltip>
            </div>
          </FatForm.Item>

          <FatForm.Item label={i18n.text("block.flow.node.playAudio.volume")}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Slider
                min={0}
                max={100}
                style={{ flex: 1 }}
                value={node.volume ?? 50}
                onChange={(val: number) =>
                  onUpdateNode({ id: node.id, volume: val })
                }
              />
              <InputNumber
                size="small"
                min={0}
                max={100}
                style={{ width: 60 }}
                value={node.volume ?? 50}
                onChange={(val) =>
                  onUpdateNode({ id: node.id, volume: val || 0 })
                }
              />
            </div>
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.playAudio.playSpeed")}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Select
                size="small"
                style={{ flex: 1 }}
                value={node.playSpeed ?? 1.0}
                onChange={(val) =>
                  onUpdateNode({ id: node.id, playSpeed: val })
                }
                options={playSpeedOptions}
              />
              <InputNumber
                size="small"
                step={0.1}
                min={0.1}
                max={5.0}
                style={{ width: 60 }}
                value={node.playSpeed ?? 1.0}
                onChange={(val) =>
                  onUpdateNode({ id: node.id, playSpeed: val || 1.0 })
                }
              />
            </div>
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.playAudio.loopCount")}
          >
            <InputNumber
              size="small"
              min={1}
              style={{ width: "100%" }}
              value={node.loopCount ?? 1}
              onChange={(val) =>
                onUpdateNode({ id: node.id, loopCount: val || 1 })
              }
            />
          </FatForm.Item>
        </FatForm>
      </FlowCollapse>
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

export default PlayAudioNodeEdit;
