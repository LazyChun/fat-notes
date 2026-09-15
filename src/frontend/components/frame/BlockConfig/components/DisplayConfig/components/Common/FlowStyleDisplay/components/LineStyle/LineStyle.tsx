import React from "react";
import { useI18n } from "hooks";
import { FatForm, ColorSelector } from "components";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { Select, Space } from "antd";

interface LineStyleProps {
  flowStyleConf: Block.FlowStyle;
  onUpdateFlowLine: (newLine: Block.FlowLineStyle) => void;
}

const LineStyle = (props: LineStyleProps) => {
  const { flowStyleConf, onUpdateFlowLine } = props;
  const i18n = useI18n();
  const line = flowStyleConf.line;
  const handleChange = (lineStyle: string) => {
    onUpdateFlowLine({ ...flowStyleConf.line, lineStyle });
  };
  const handleChangeColor = (color: string) => {
    onUpdateFlowLine({ ...flowStyleConf.line, color });
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.flow.flowStyle.line.lineStyle.title")}
          </DisplayHighLight>
        }
      >
        <Space>
          <Select
            value={line.lineStyle}
            style={{ minWidth: 90 }}
            onSelect={(v) => handleChange(v)}
          >
            <Select.Option value={"solid"}>
              <DisplayHighLight>
                {i18n.text("block.flow.flowStyle.line.lineStyle.solid")}
              </DisplayHighLight>
            </Select.Option>
            <Select.Option value={"dash"}>
              <DisplayHighLight>
                {i18n.text("block.flow.flowStyle.line.lineStyle.dash")}
              </DisplayHighLight>
            </Select.Option>
          </Select>
          <ColorSelector
            value={line.color}
            onSelect={handleChangeColor}
            type={"textBg"}
          />
        </Space>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default LineStyle;
