import React from "react";
import { Select } from "antd";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { DisplayBox, DisplayHighLight } from "../../../../Common";

interface LineRouteTypeProps {
  flowStyleConf: Block.FlowStyle;
  onUpdateFlowLine: (newLine: Block.FlowLineStyle) => void;
}

// 连线路径风格
const LineRouteType = (props: LineRouteTypeProps) => {
  const { flowStyleConf, onUpdateFlowLine } = props;
  const i18n = useI18n();
  const routeType = flowStyleConf.line.routeType || "smooth";
  const handleChange = (routeType: string) => {
    onUpdateFlowLine({ ...flowStyleConf.line, routeType });
  };

  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.flow.flowStyle.line.routeType.title")}
          </DisplayHighLight>
        }
      >
        <Select value={routeType} onSelect={(v) => handleChange(v)}>
          <Select.Option value={"smooth"}>
            <DisplayHighLight>
              {i18n.text("block.flow.flowStyle.line.routeType.smooth")}
            </DisplayHighLight>
          </Select.Option>
          <Select.Option value={"manhattan"}>
            <DisplayHighLight>
              {i18n.text("block.flow.flowStyle.line.routeType.manhattan")}
            </DisplayHighLight>
          </Select.Option>
        </Select>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default LineRouteType;
