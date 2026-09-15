import React from "react";
import { FatForm } from "components";
import { DisplayCollapse } from "../../Common";
import { useI18n } from "hooks";
import {
  BgColor,
  BorderRadius,
  BordersWidth,
  Padding,
  ShowMode,
  ShowShadow,
  ShowToolbar,
  ToolbarPosition,
} from "./components";

interface FlowToolbarDisplayProps {
  toolbarConf: Block.FlowToolbar;
  onUpdateToolbar: (newToolbar: Block.FlowToolbar) => void;
  toobarPath: string;
}

// Flow图Toolbar配置
const FlowToolbarDisplay = (props: FlowToolbarDisplayProps) => {
  const { toolbarConf, onUpdateToolbar, toobarPath } = props;
  const i18n = useI18n();
  return (
    <DisplayCollapse
      title={i18n.text("block.flow.toolbar.title")}
      defaultExpand={false}
    >
      <FatForm>
        <ShowToolbar
          toolbarConf={toolbarConf}
          onUpdateToolbar={onUpdateToolbar}
        />
        <ShowMode toolbarConf={toolbarConf} onUpdateToolbar={onUpdateToolbar} />
        <ToolbarPosition
          toolbarConf={toolbarConf}
          onUpdateToolbar={onUpdateToolbar}
        />
        <BgColor toolbarConf={toolbarConf} onUpdateToolbar={onUpdateToolbar} />
        <ShowShadow
          toolbarConf={toolbarConf}
          onUpdateToolbar={onUpdateToolbar}
        />
        <Padding toolbarPath={toobarPath} />
        <BordersWidth toolbarPath={toobarPath} />
        <BorderRadius toolbarPath={toobarPath} />
      </FatForm>
    </DisplayCollapse>
  );
};

export default FlowToolbarDisplay;
