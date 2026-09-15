import React from "react";
import { useI18n } from "hooks";
import { FatForm, ColorSelector } from "components";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { Select, Space } from "antd";

interface RunningLineStyleProps {
  runningStyle: Block.FlowRunningStyle;
  onUpdateRunningStyle: (newStyle: Block.FlowRunningStyle) => void;
}

const RunningLineStyle = (props: RunningLineStyleProps) => {
  const { runningStyle, onUpdateRunningStyle } = props;
  const i18n = useI18n();

  const handleTypeChange = (lineType: string) => {
    onUpdateRunningStyle({ ...runningStyle, lineType });
  };
  const handleColorChange = (lineColor: string) => {
    onUpdateRunningStyle({ ...runningStyle, lineColor });
  };

  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.flow.flowRunningStyle.lineType")}
          </DisplayHighLight>
        }
      >
        <Space>
          <Select
            value={runningStyle.lineType}
            style={{ minWidth: 90 }}
            onSelect={(v) => handleTypeChange(v)}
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
            value={runningStyle.lineColor}
            onSelect={handleColorChange}
            type={"textBg"}
          />
        </Space>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default RunningLineStyle;
