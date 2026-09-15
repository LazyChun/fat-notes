import React from "react";
import { Form, Switch } from "antd";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { DisplayBox, DisplayHighLight } from "../../../../Common";

interface ShowToolbarProps {
  toolbarConf: Block.FlowToolbar;
  onUpdateToolbar: (newToolbar: Block.FlowToolbar) => void;
}

// 展示toolbar
const ShowToolbar = (props: ShowToolbarProps) => {
  const { toolbarConf, onUpdateToolbar } = props;
  const i18n = useI18n();
  const show = toolbarConf?.show;
  const handleChange = (show: boolean) => {
    onUpdateToolbar({ ...toolbarConf, show });
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.flow.toolbar.show")}
          </DisplayHighLight>
        }
      >
        <Switch onChange={handleChange} checked={!!show} />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default ShowToolbar;
