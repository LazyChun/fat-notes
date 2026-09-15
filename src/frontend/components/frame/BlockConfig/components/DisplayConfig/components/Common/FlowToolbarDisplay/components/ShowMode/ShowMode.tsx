import React from "react";
import { Select } from "antd";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { DisplayBox, DisplayHighLight } from "../../../../Common";

interface ShowModeProps {
  toolbarConf: Block.FlowToolbar;
  onUpdateToolbar: (newToolbar: Block.FlowToolbar) => void;
}

// 展示模式
const ShowMode = (props: ShowModeProps) => {
  const { toolbarConf, onUpdateToolbar } = props;
  const i18n = useI18n();
  const showMode = toolbarConf?.showMode || "hover";
  const handleChange = (showMode: string) => {
    onUpdateToolbar({ ...toolbarConf, showMode });
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.flow.toolbar.showMode")}
          </DisplayHighLight>
        }
      >
        <Select value={showMode} onSelect={(v) => handleChange(v)}>
          <Select.Option value={"hover"}>
            <DisplayHighLight>
              {i18n.text("block.flow.toolbar.showMode.hover")}
            </DisplayHighLight>
          </Select.Option>
          <Select.Option value={"normal"}>
            <DisplayHighLight>
              {i18n.text("block.flow.toolbar.showMode.normal")}
            </DisplayHighLight>
          </Select.Option>
        </Select>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default ShowMode;
