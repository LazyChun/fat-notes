import React from "react";
import styles from "./AudioTranscodeNodeEdit.less";
import {
  VarsInputs,
  BlockLine,
  VarsOutputs,
  ErrorHandle,
  FlowCollapse,
  ActionsAfterDone,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import { FatForm, Tip } from "components";
import { AutoComplete, Col, Row, Space } from "antd";
import { InfoCircleOutlined } from "@ant-design/icons";
import AudioPathInput from "./components/AudioPathInput/AudioPathInput";
import OutputAudioPathInput from "./components/OutputAudioPathInput/OutputAudioPathInput";
import OutputAudioFormatSelect from "./components/OutputAudioFormatSelect/OutputAudioFormatSelect";

const AudioTranscodeNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node, onUpdateNode } =
    useFlowNode<LogicFlow.AudioTranscodeNode>();

  const volumeOptions = [
    { value: "" },
    { value: "0" },
    { value: "30" },
    { value: "50" },
    { value: "80" },
    { value: "100" },
  ];

  const handleVolumeChange = (val: string) => {
    const raw = (val || "").trim();
    if (raw === "") {
      onUpdateNode({ id: node.id, volume: undefined });
      return;
    }
    const num = parseInt(raw, 10);
    if (!isNaN(num)) {
      const fixed = Math.max(0, Math.min(100, num));
      onUpdateNode({ id: node.id, volume: fixed });
    }
  };

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.audioTranscode.config")}
      >
        <FatForm className={styles.form}>
          <AudioPathInput />
          <OutputAudioPathInput />
          <OutputAudioFormatSelect />

          <Row justify="space-between" align="middle" style={{ marginTop: 8 }}>
            <Col>
              <Space>
                <span>
                  {i18n.text("block.flow.node.audioTranscode.volume")}
                </span>
                <Tip
                  title={i18n.text(
                    "block.flow.node.audioTranscode.volume.tip",
                  )}
                >
                  <InfoCircleOutlined />
                </Tip>
              </Space>
            </Col>
            <Col>
              <Space.Compact size="small">
                <AutoComplete
                  options={volumeOptions}
                  size="small"
                  value={node.volume === undefined ? "" : String(node.volume)}
                  onChange={handleVolumeChange}
                  style={{ width: 100 }}
                />
                <Space.Addon>%</Space.Addon>
              </Space.Compact>
            </Col>
          </Row>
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

export default AudioTranscodeNodeEdit;
