import React from "react";
import { useI18n } from "hooks";
import { FatForm, ColorSelector } from "components";
import { DisplayBox, DisplayHighLight } from "../../../../Common";

interface RunningCardStyleProps {
  runningStyle: Block.FlowRunningStyle;
  onUpdateRunningStyle: (newStyle: Block.FlowRunningStyle) => void;
}

const RunningCardStyle = (props: RunningCardStyleProps) => {
  const { runningStyle, onUpdateRunningStyle } = props;
  const i18n = useI18n();

  const handleChange = (cardBorderColor: string) => {
    onUpdateRunningStyle({ ...runningStyle, cardBorderColor });
  };

  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.flow.flowRunningStyle.cardBorderColor")}
          </DisplayHighLight>
        }
      >
        <ColorSelector
          value={runningStyle.cardBorderColor}
          onSelect={handleChange}
          type={"textBg"}
        />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default RunningCardStyle;
