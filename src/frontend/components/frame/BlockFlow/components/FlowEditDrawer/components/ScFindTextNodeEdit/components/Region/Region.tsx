import React, { useMemo } from "react";
import "./Region.less";
import { FatForm } from "components";
import { useFlowNode, useI18n } from "hooks";
import { InputNumber, Row, Col, Space } from "antd";
import { MouseRegionPicker } from "../../../base";

const Region = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScFindTextNode>();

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

  return (
    <FatForm.Item label={i18n.text("block.flow.node.config.scFindText.region")}>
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
              textKey="block.flow.node.config.scFindText.region.pick"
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
