import React, { useMemo } from "react";
import styles from "./ScFindColorNodeEdit.less";
import {
  BlockLine,
  VarsOutputs,
  ErrorHandle,
  FlowCollapse,
  VarsInputs,
  ActionsAfterDone,
  MouseRegionPicker,
  MouseColorPicker,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import { ColorSelector, EasyVarInput, FatForm, VarInput } from "components";
import { Col, InputNumber, Radio, Row, Select, Space } from "antd";

const ScFindColorNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node, onUpdateNode, vars } =
    useFlowNode<LogicFlow.ScFindColorNode>();

  const similarity = node.similarity ?? 0.9;

  const baseRegion = useMemo<LogicFlow.ScRegion>(() => {
    return {
      x: node.region?.x ?? 0,
      y: node.region?.y ?? 0,
      w: node.region?.w ?? 1920,
      h: node.region?.h ?? 1080,
    };
  }, [node.region?.h, node.region?.w, node.region?.x, node.region?.y]);

  const x1 = baseRegion.x;
  const y1 = baseRegion.y;
  const x2 = baseRegion.x + baseRegion.w;
  const y2 = baseRegion.y + baseRegion.h;

  const updateRegion = (newRegion: Partial<LogicFlow.ScRegion>) => {
    onUpdateNode({
      id: node.id,
      region: { ...baseRegion, ...newRegion },
    });
  };

  const directionValue = useMemo(() => {
    const d = node.direction;
    if (typeof d === "string" && d.trim()) {
      return d;
    }
    if (typeof d === "number" && Number.isFinite(d)) {
      const map: Record<number, string> = {
        0: "leftTopToRightBottom",
        1: "rightTopToLeftBottom",
        2: "leftBottomToRightTop",
        3: "rightBottomToLeftTop",
        4: "centerToOut",
        5: "outToCenter",
      };
      return map[d] ?? "leftTopToRightBottom";
    }
    return "leftTopToRightBottom";
  }, [node.direction]);

  const directionOptions = useMemo(
    () => [
      {
        value: "leftTopToRightBottom",
        label: i18n.text(
          "block.flow.node.config.scFindColor.direction.leftTopToRightBottom",
        ),
      },
      {
        value: "rightTopToLeftBottom",
        label: i18n.text(
          "block.flow.node.config.scFindColor.direction.rightTopToLeftBottom",
        ),
      },
      {
        value: "leftBottomToRightTop",
        label: i18n.text(
          "block.flow.node.config.scFindColor.direction.leftBottomToRightTop",
        ),
      },
      {
        value: "rightBottomToLeftTop",
        label: i18n.text(
          "block.flow.node.config.scFindColor.direction.rightBottomToLeftTop",
        ),
      },
      {
        value: "centerToOut",
        label: i18n.text(
          "block.flow.node.config.scFindColor.direction.centerToOut",
        ),
      },
      {
        value: "outToCenter",
        label: i18n.text(
          "block.flow.node.config.scFindColor.direction.outToCenter",
        ),
      },
    ],
    [i18n.locale],
  );

  const findType = node.findType || "repeat";
  const repeatCount = node.repeatCount || 1;
  const interval = node.interval || 200;
  const timeout = node.timeout || 60;

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.config.scFindColor.settings")}
      >
        <FatForm className={styles.form}>
          <FatForm.Item
            label={i18n.text("block.flow.node.config.scFindColor.color")}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <ColorSelector
                value={node.color}
                onSelect={(c) => onUpdateNode({ id: node.id, color: c || "" })}
              />
              <EasyVarInput
                vars={vars}
                size="small"
                style={{ flex: 1 }}
                value={node.color || ""}
                onChange={(e) =>
                  onUpdateNode({ id: node.id, color: e.target.value })
                }
                placeholder={i18n.text(
                  "block.flow.node.config.scFindColor.color.placeholder",
                )}
              />
              <MouseColorPicker
                onPick={(c) => onUpdateNode({ id: node.id, color: c })}
              />
            </div>
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.config.scFindColor.region")}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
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
                    textKey="block.flow.node.config.scFindColor.region.pick"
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

          <FatForm.Item
            label={i18n.text("block.flow.node.config.scFindColor.similarity")}
          >
            <InputNumber
              value={similarity * 100}
              min={0}
              max={100}
              onChange={(v) =>
                onUpdateNode({
                  id: node.id,
                  similarity: v !== null ? Number(v) / 100 : 0.9,
                })
              }
              suffix={<span>%</span>}
              style={{ width: "100%" }}
            />
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.config.scFindColor.direction")}
          >
            <Select
              size="small"
              style={{ width: "100%" }}
              value={directionValue}
              onChange={(v) => onUpdateNode({ id: node.id, direction: v })}
              options={directionOptions}
            />
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.config.scFindColor.multiColors")}
          >
            <VarInput
              vars={vars}
              height={72}
              value={node.multiColors || ""}
              onChange={(v) => onUpdateNode({ id: node.id, multiColors: v })}
              placeholder={i18n.text(
                "block.flow.node.config.scFindColor.multiColors.placeholder",
              )}
            />
          </FatForm.Item>
        </FatForm>
      </FlowCollapse>
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text(
          "block.flow.node.config.scFindColor.timesAndInterval",
        )}
      >
        <FatForm className={styles.form}>
          <FatForm.Item
            label={i18n.text("block.flow.node.config.scFindColor.findType")}
          >
            <Radio.Group
              value={findType}
              onChange={(e) =>
                onUpdateNode({ id: node.id, findType: e.target.value })
              }
            >
              <Space orientation="vertical">
                <Radio value="repeat">
                  {i18n.text(
                    "block.flow.node.config.scFindColor.findType.repeat",
                  )}
                  <InputNumber
                    size="small"
                    min={1}
                    value={repeatCount}
                    onChange={(v) =>
                      onUpdateNode({ id: node.id, repeatCount: v || 1 })
                    }
                    style={{ width: 60, margin: "0 8px" }}
                    disabled={findType !== "repeat"}
                  />
                  {i18n.text(
                    "block.flow.node.config.scFindColor.findType.times",
                  )}
                </Radio>
                <Radio value="loop">
                  {i18n.text(
                    "block.flow.node.config.scFindColor.findType.loop",
                  )}
                </Radio>
              </Space>
            </Radio.Group>
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.config.scFindColor.interval")}
          >
            <span>
              {i18n.text("block.flow.node.config.scFindColor.interval.every")}
            </span>
            <InputNumber
              value={interval}
              min={0}
              onChange={(v) =>
                onUpdateNode({ id: node.id, interval: v || 200 })
              }
              style={{ width: 80, margin: "0 8px" }}
            />
            <span>
              {i18n.text("block.flow.node.config.scFindColor.interval.ms")}
            </span>
          </FatForm.Item>

          {findType === "loop" && (
            <FatForm.Item
              label={i18n.text("block.flow.node.config.scFindColor.timeout")}
            >
              <Space.Compact block>
                <InputNumber
                  value={timeout}
                  min={1}
                  onChange={(v) =>
                    onUpdateNode({ id: node.id, timeout: v || 60 })
                  }
                  style={{ width: "100%" }}
                />
                <Space.Addon>
                  {i18n.text(
                    "block.flow.node.config.scFindColor.timeout.unit",
                  )}
                </Space.Addon>
              </Space.Compact>
            </FatForm.Item>
          )}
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

export default ScFindColorNodeEdit;
