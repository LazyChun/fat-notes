import React from "react";
import { useI18n } from "hooks";
import { FatForm, ColorSelector } from "components";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { Select, Space } from "antd";

interface LineHoverStyleProps {
  flowStyleConf: Block.FlowStyle;
  onUpdateFlowLine: (newLine: Block.FlowLineStyle) => void;
}

const LineHoverStyle = (props: LineHoverStyleProps) => {
  const { flowStyleConf, onUpdateFlowLine } = props;
  const i18n = useI18n();
  const line = flowStyleConf.line;
  const handleChange = (lineStyle: string) => {
    onUpdateFlowLine({ ...flowStyleConf.line, hoverStyle: lineStyle });
  };
  const handleChangeColor = (color: string) => {
    onUpdateFlowLine({ ...flowStyleConf.line, hoverColor: color });
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.flow.flowStyle.line.lineHoverStyle.title")}
          </DisplayHighLight>
        }
      >
        <Space>
          <Select
            style={{ minWidth: 90 }}
            value={line.hoverStyle}
            onSelect={(v) => handleChange(v)}
          >
            <Select.Option value={"none"}>
              <DisplayHighLight>
                {i18n.text("block.flow.flowStyle.line.lineStyle.none")}
              </DisplayHighLight>
            </Select.Option>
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
            value={line.hoverColor}
            onSelect={handleChangeColor}
            type={"textBg"}
          />
        </Space>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default LineHoverStyle;
