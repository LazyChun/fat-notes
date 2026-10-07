import React from "react";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { InputNumber, Row, Col, Space } from "antd";
import { MouseRegionPicker } from "../../../base";
import "./Region.less";

const Region = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScScreenshotNode>();
  const { x = 0, y = 0, w = 1920, h = 1080 } = node.region || {};

  const x1 = x;
  const y1 = y;
  const x2 = x + w;
  const y2 = y + h;

  const updateRegion = (newRegion: Partial<LogicFlow.ScRegion>) => {
    onUpdateNode({
      id: node.id,
      region: { ...node.region, ...newRegion },
    });
  };

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.config.scScreenshot.region")}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <Row gutter={[8, 8]} align="middle">
          <Col span={9}>
            <Space.Compact size="small" block>
              <Space.Addon>X1</Space.Addon>
              <InputNumber
                value={x1}
                onChange={(v) =>
                  v !== null && updateRegion({ x: Number(v), w: x2 - Number(v) })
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
                  v !== null && updateRegion({ y: Number(v), h: y2 - Number(v) })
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
  );
};

export default Region;
