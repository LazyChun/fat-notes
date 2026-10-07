import React from "react";
import styles from "./VideoTranscodeNodeEdit.less";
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
import VideoPathInput from "./components/VideoPathInput/VideoPathInput";
import OutputVideoPathInput from "./components/OutputVideoPathInput/OutputVideoPathInput";
import OutputVideoFormatSelect from "./components/OutputVideoFormatSelect/OutputVideoFormatSelect";

const VideoTranscodeNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node, onUpdateNode } =
    useFlowNode<LogicFlow.VideoTranscodeNode>();

  const volumeOptions = [
    { value: "" },
    { value: "0" },
    { value: "30" },
    { value: "50" },
    { value: "80" },
    { value: "100" },
  ];

  const frameRateOptions = [
    { value: "" },
    { value: "23.976" },
    { value: "24" },
    { value: "25" },
    { value: "30" },
    { value: "60" },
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

  const handleFrameRateChange = (val: string) => {
    const raw = (val || "").trim();
    if (raw === "") {
      onUpdateNode({ id: node.id, frameRate: undefined });
      return;
    }
    const num = parseFloat(raw);
    if (!isNaN(num) && num > 0) {
      onUpdateNode({ id: node.id, frameRate: num });
    }
  };

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.videoTranscode.config")}
      >
        <FatForm className={styles.form}>
          <VideoPathInput />
          <OutputVideoPathInput />
          <OutputVideoFormatSelect />

          <Row justify="space-between" align="middle" style={{ marginTop: 8 }}>
            <Col>
              <Space>
                <span>{i18n.text("block.flow.node.videoTranscode.volume")}</span>
                <Tip title={i18n.text("block.flow.node.videoTranscode.volume.tip")}>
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

          <Row justify="space-between" align="middle" style={{ marginTop: 8 }}>
            <Col>
              <Space>
                <span>
                  {i18n.text("block.flow.node.videoTranscode.frameRate")}
                </span>
                <Tip
                  title={i18n.text("block.flow.node.videoTranscode.frameRate.tip")}
                >
                  <InfoCircleOutlined />
                </Tip>
              </Space>
            </Col>
            <Col>
              <Space.Compact size="small">
                <AutoComplete
                  options={frameRateOptions}
                  size="small"
                  value={
                    node.frameRate === undefined ? "" : String(node.frameRate)
                  }
                  onChange={handleFrameRateChange}
                  style={{ width: 100 }}
                />
                <Space.Addon>fps</Space.Addon>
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

export default VideoTranscodeNodeEdit;

