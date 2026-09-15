import React from "react";
import styles from "./PanelDisplay.less";
import classNames from "classnames";
import { DisplayCollapse } from "../../Common";
import { useI18n } from "hooks";
import {
  BgColor,
  TitleAlign,
  ShowShadow,
  BorderRadius,
  BordersWidth,
  TitleHighLight,
  Padding,
} from "./components";
import { FatForm } from "components";

interface PanelDisplayProps {
  hideTitleAlign?: boolean;
}

// 卡片外框配置
const PanelDisplay = (props: PanelDisplayProps) => {
  const { hideTitleAlign } = props;
  const i18n = useI18n();
  return (
    <DisplayCollapse
      title={i18n.text("block.config.display.panel")}
      defaultExpand={false}
    >
      <FatForm>
        <BgColor />
        <TitleAlign hideTitleAlign={hideTitleAlign} />
        <TitleHighLight />
        <ShowShadow />
        <Padding />
        <BordersWidth />
        <BorderRadius />
      </FatForm>
    </DisplayCollapse>
  );
};

export default PanelDisplay;
