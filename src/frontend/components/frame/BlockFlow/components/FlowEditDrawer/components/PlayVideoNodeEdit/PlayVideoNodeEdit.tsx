import React, { useMemo } from "react";
import styles from "./PlayVideoNodeEdit.less";
import {
  VarsInputs,
  BlockLine,
  VarsOutputs,
  ErrorHandle,
  FlowCollapse,
  MousePosPicker,
  MouseRegionPicker,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import { FatForm, EasyVarInput } from "components";
import {
  InputNumber,
  Slider,
  Select,
  Button,
  Tooltip,
  Row,
  Col,
  Switch,
  Space,
} from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";

const PlayVideoNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node, onUpdateNode, vars } =
    useFlowNode<LogicFlow.PlayVideoNode>();

  const handleSelectVideoFile = async () => {
    const winUid = "master";
    try {
      const result = await $.get<{ path?: string }>(`/selectFile/${winUid}`);
      if (result.isOk && result.data?.path) {
        onUpdateNode({ id: node.id, videoPath: result.data.path });
      }
    } catch (error) {
      console.error("选择文件失败:", error);
    }
  };

  const playSpeedOptions = useMemo(() => {
    return [
      {
        label: i18n.text("block.flow.node.playVideo.playSpeed.option", {
          speed: "0.5x",
        }),
        value: 0.5,
      },
      {
        label: i18n.text("block.flow.node.playVideo.playSpeed.option", {
          speed: "1.0x",
        }),
        value: 1.0,
      },
      {
        label: i18n.text("block.flow.node.playVideo.playSpeed.option", {
          speed: "1.5x",
        }),
        value: 1.5,
      },
      {
        label: i18n.text("block.flow.node.playVideo.playSpeed.option", {
          speed: "2.0x",
        }),
        value: 2.0,
      },
    ];
  }, [i18n.locale]);

  const screenTypeOptions = useMemo(() => {
    return [
      {
        label: i18n.text("block.flow.node.playVideo.screenType.full"),
        value: "full",
      },
      {
        label: i18n.text("block.flow.node.playVideo.screenType.window"),
        value: "window",
      },
      {
        label: i18n.text("block.flow.node.playVideo.screenType.custom"),
        value: "custom",
      },
    ];
  }, [i18n.locale]);

  const screenType = String(node.screenType || "window");
  const isMute = node.isMute ?? false;
  const autoClose = node.autoClose ?? true;
  const hideHeader = node.hideHeader ?? false;
  const windowOpacity = node.windowOpacity ?? 100;

  const baseRegion = useMemo<LogicFlow.ScRegion>(() => {
    return {
      x: node.region?.x ?? 0,
      y: node.region?.y ?? 0,
      w: node.region?.w ?? 1920,
      h: node.region?.h ?? 1080,
    };
  }, [node.region?.h, node.region?.w, node.region?.x, node.region?.y]);

  const x1 = baseRegion.x ?? 0;
  const y1 = baseRegion.y ?? 0;
  const x2 = (baseRegion.x ?? 0) + (baseRegion.w ?? 1920);
  const y2 = (baseRegion.y ?? 0) + (baseRegion.h ?? 1080);

  const updateRegion = (newRegion: Partial<LogicFlow.ScRegion>) => {
    onUpdateNode({
      id: node.id,
      region: { ...baseRegion, ...newRegion },
    });
  };

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.playVideo.config")}
      >
        <FatForm className={styles.form}>
          <FatForm.Item
            label={i18n.text("block.flow.node.playVideo.videoPath")}
          >
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <div style={{ flex: 1 }}>
                <EasyVarInput
                  vars={vars}
                  size="small"
                  value={node.videoPath || ""}
                  onChange={(e) =>
                    onUpdateNode({ id: node.id, videoPath: e.target.value })
                  }
                  placeholder={i18n.text(
                    "block.flow.node.playVideo.videoPath.placeholder",
                  )}
                />
              </div>
              <Tooltip
                title={i18n.text("block.flow.node.playVideo.videoPath.select")}
              >
                <Button
                  size="small"
                  icon={<FolderOpenOutlined />}
                  onClick={handleSelectVideoFile}
                />
              </Tooltip>
            </div>
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.playVideo.screenType")}
          >
            <Select
              size="small"
              style={{ width: "100%" }}
              value={screenType}
              options={screenTypeOptions}
              onChange={(val) =>
                onUpdateNode({
                  id: node.id,
                  screenType: String(val || "window"),
                })
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.playVideo.hideHeader")}
            valuePropName="checked"
          >
            <Switch
              checked={hideHeader}
              size="small"
              onChange={(checked) =>
                onUpdateNode({ id: node.id, hideHeader: checked })
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.playVideo.windowOpacity")}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Slider
                min={0}
                max={100}
                style={{ flex: 1 }}
                value={windowOpacity}
                onChange={(val: number) =>
                  onUpdateNode({ id: node.id, windowOpacity: val })
                }
              />
              <InputNumber
                size="small"
                min={0}
                max={100}
                style={{ width: 60 }}
                value={windowOpacity}
                onChange={(val) =>
                  onUpdateNode({
                    id: node.id,
                    windowOpacity: Number(val ?? 100),
                  })
                }
              />
            </div>
          </FatForm.Item>

          {screenType === "window" ? (
            <FatForm.Item
              label={i18n.text("block.flow.node.playVideo.windowPosition")}
            >
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <InputNumber
                  size="small"
                  style={{ flex: 1 }}
                  value={node.windowPosition?.x}
                  placeholder="x"
                  onChange={(val) => {
                    const next = {
                      x: Number(val ?? 0),
                      y: Number(node.windowPosition?.y ?? 0),
                    };
                    onUpdateNode({ id: node.id, windowPosition: next });
                  }}
                />
                <InputNumber
                  size="small"
                  style={{ flex: 1 }}
                  value={node.windowPosition?.y}
                  placeholder="y"
                  onChange={(val) => {
                    const next = {
                      x: Number(node.windowPosition?.x ?? 0),
                      y: Number(val ?? 0),
                    };
                    onUpdateNode({ id: node.id, windowPosition: next });
                  }}
                />
                <MousePosPicker
                  onPick={(pos) =>
                    onUpdateNode({
                      id: node.id,
                      windowPosition: { x: pos.x, y: pos.y },
                    })
                  }
                />
              </div>
            </FatForm.Item>
          ) : null}

          {screenType === "custom" ? (
            <FatForm.Item
              label={i18n.text("block.flow.node.playVideo.region")}
            >
              <div
                style={{ display: "flex", flexDirection: "column", gap: 12 }}
              >
                <Row gutter={[8, 8]} align="middle">
                  <Col span={9}>
                    <Space.Compact size="small" block>
                      <Space.Addon>X1</Space.Addon>
                      <InputNumber
                        value={x1}
                        onChange={(v) =>
                          v !== null &&
                          updateRegion({ x: Number(v), w: x2 - Number(v) })
                        }
                        size="small"
                        style={{ width: "100%" }}
                      />
                    </Space.Compact>
                  </Col>
                  <Col span={9}>
                    <Space.Compact size="small" block>
                      <Space.Addon>Y1</Space.Addon>
                      <InputNumber
                        value={y1}
                        onChange={(v) =>
                          v !== null &&
                          updateRegion({ y: Number(v), h: y2 - Number(v) })
                        }
                        size="small"
                        style={{ width: "100%" }}
                      />
                    </Space.Compact>
                  </Col>
                  <Col span={6} style={{ textAlign: "right" }}>
                    <MouseRegionPicker
                      onPick={(region) =>
                        updateRegion({
                          x: region.x,
                          y: region.y,
                          w: region.w,
                          h: region.h,
                        })
                      }
                    />
                  </Col>
                  <Col span={9}>
                    <Space.Compact size="small" block>
                      <Space.Addon>X2</Space.Addon>
                      <InputNumber
                        value={x2}
                        onChange={(v) =>
                          v !== null && updateRegion({ w: Number(v) - x1 })
                        }
                        size="small"
                        style={{ width: "100%" }}
                      />
                    </Space.Compact>
                  </Col>
                  <Col span={9}>
                    <Space.Compact size="small" block>
                      <Space.Addon>Y2</Space.Addon>
                      <InputNumber
                        value={y2}
                        onChange={(v) =>
                          v !== null && updateRegion({ h: Number(v) - y1 })
                        }
                        size="small"
                        style={{ width: "100%" }}
                      />
                    </Space.Compact>
                  </Col>
                  <Col span={6} />
                </Row>
              </div>
            </FatForm.Item>
          ) : null}

          <FatForm.Item label={i18n.text("block.flow.node.playVideo.volume")}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Slider
                min={0}
                max={100}
                style={{ flex: 1 }}
                disabled={isMute}
                value={node.volume ?? 50}
                onChange={(val: number) =>
                  onUpdateNode({ id: node.id, volume: val })
                }
              />
              <InputNumber
                size="small"
                min={0}
                max={100}
                disabled={isMute}
                style={{ width: 60 }}
                value={node.volume ?? 50}
                onChange={(val) =>
                  onUpdateNode({ id: node.id, volume: Number(val ?? 0) })
                }
              />
            </div>
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.playVideo.isMute")}
            valuePropName="checked"
          >
            <Switch
              checked={isMute}
              size="small"
              onChange={(checked) =>
                onUpdateNode({ id: node.id, isMute: checked })
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.playVideo.playSpeed")}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Select
                size="small"
                style={{ flex: 1 }}
                value={node.playSpeed ?? 1.0}
                onChange={(val) =>
                  onUpdateNode({ id: node.id, playSpeed: Number(val ?? 1.0) })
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
                  onUpdateNode({ id: node.id, playSpeed: Number(val ?? 1.0) })
                }
              />
            </div>
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.playVideo.autoClose")}
            valuePropName="checked"
          >
            <Switch
              checked={autoClose}
              size="small"
              onChange={(checked) =>
                onUpdateNode({ id: node.id, autoClose: checked })
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.playVideo.loopCount")}
          >
            <InputNumber
              size="small"
              min={1}
              style={{ width: "100%" }}
              value={node.loopCount ?? 1}
              onChange={(val) =>
                onUpdateNode({ id: node.id, loopCount: Number(val ?? 1) })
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

export default PlayVideoNodeEdit;
