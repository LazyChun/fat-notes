import React from "react";
import { Switch } from "antd";
import { useI18n } from "hooks";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { FatForm } from "components";

interface ShowShadowProps {
  toolbarConf: Block.FlowToolbar;
  onUpdateToolbar: (newToolbar: Block.FlowToolbar) => void;
}

// 展示阴影
const ShowShadow = (props: ShowShadowProps) => {
  const { toolbarConf, onUpdateToolbar } = props;
  const i18n = useI18n();
  const showShadow = toolbarConf?.showShadow;
  const handleChange = (show: boolean) => {
    onUpdateToolbar({ ...toolbarConf, showShadow: show });
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("common.config.display.panel.title.openShadow")}
          </DisplayHighLight>
        }
      >
        <Switch onChange={handleChange} checked={!!showShadow} />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default ShowShadow;
