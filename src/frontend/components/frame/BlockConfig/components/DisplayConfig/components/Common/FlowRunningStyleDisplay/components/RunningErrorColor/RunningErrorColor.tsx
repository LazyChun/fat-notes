import React from "react";
import { useI18n } from "hooks";
import { FatForm, ColorSelector } from "components";
import { DisplayBox, DisplayHighLight } from "../../../../Common";

interface RunningErrorColorProps {
  runningStyle: Block.FlowRunningStyle;
  onUpdateRunningStyle: (newStyle: Block.FlowRunningStyle) => void;
}

const RunningErrorColor = (props: RunningErrorColorProps) => {
  const { runningStyle, onUpdateRunningStyle } = props;
  const i18n = useI18n();

  const handleChange = (errorColor: string) => {
    onUpdateRunningStyle({ ...runningStyle, errorColor });
  };

  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.flow.flowRunningStyle.errorColor")}
          </DisplayHighLight>
        }
      >
        <ColorSelector
          value={runningStyle.errorColor}
          onSelect={handleChange}
          type={"textBg"}
        />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default RunningErrorColor;
