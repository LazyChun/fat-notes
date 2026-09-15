import React from "react";
import { DisplayCollapse } from "../../Common";
import { FatForm } from "components";
import { useI18n } from "hooks";
import {
  TooltipTypeSelector,
  TooltipFont,
  TooltipBordersRadius,
  TooltipBordersWidth,
  TooltipShadow,
  TooltipPadding,
  TooltipOpen,
} from "./components";

// 浮层配置
const TooltipDisplay = () => {
  const i18n = useI18n();
  return (
    <DisplayCollapse
      title={i18n.text("block.config.display.tooltip")}
      defaultExpand={false}
    >
      <FatForm>
        <TooltipOpen />
        <TooltipTypeSelector />
        <TooltipFont />
        <TooltipShadow />
        <TooltipPadding />
        <TooltipBordersWidth />
        <TooltipBordersRadius />
      </FatForm>
    </DisplayCollapse>
  );
};

export default TooltipDisplay;
