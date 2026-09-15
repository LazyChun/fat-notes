import React from "react";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { Select } from "antd";

interface RunningLineAnimationProps {
  runningStyle: Block.FlowRunningStyle;
  onUpdateRunningStyle: (newStyle: Block.FlowRunningStyle) => void;
}

const RunningLineAnimation = (props: RunningLineAnimationProps) => {
  const { runningStyle, onUpdateRunningStyle } = props;
  const i18n = useI18n();

  const handleChange = (lineAnimation: string) => {
    onUpdateRunningStyle({ ...runningStyle, lineAnimation });
  };

  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.flow.flowRunningStyle.lineAnimation")}
          </DisplayHighLight>
        }
      >
        <Select
          value={runningStyle.lineAnimation}
          onSelect={(v) => handleChange(v)}
        >
          <Select.Option value={"none"}>
            <DisplayHighLight>
              {i18n.text("block.flow.flowRunningStyle.lineAnimation.none")}
            </DisplayHighLight>
          </Select.Option>
          <Select.Option value={"dashMove"}>
            <DisplayHighLight>
              {i18n.text(
                "block.flow.flowRunningStyle.lineAnimation.dashMove"
              )}
            </DisplayHighLight>
          </Select.Option>
          <Select.Option value={"dotMove"}>
            <DisplayHighLight>
              {i18n.text("block.flow.flowRunningStyle.lineAnimation.dotMove")}
            </DisplayHighLight>
          </Select.Option>
        </Select>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default RunningLineAnimation;
