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
  EventTagsHide,
} from "./components";
import { FatForm } from "components";
import { When } from "react-if";

interface PanelDisplayProps {
  hideTitleAlign?: boolean;
  // 标题高亮与卡片标题文本相关，设置默认样式时不展示
  hideTitleHighLight?: boolean;
  defaultExpand?: boolean;
}

// 卡片外框配置
const PanelDisplay = (props: PanelDisplayProps) => {
  const { hideTitleAlign, hideTitleHighLight, defaultExpand = false } = props;
  const i18n = useI18n();
  return (
    <DisplayCollapse
      title={i18n.text("block.config.display.panel")}
      defaultExpand={defaultExpand}
    >
      <FatForm>
        <BgColor />
        <TitleAlign hideTitleAlign={hideTitleAlign} />
        <When condition={!hideTitleHighLight}>
          <TitleHighLight />
        </When>
        <ShowShadow />
        <Padding />
        <BordersWidth />
        <BorderRadius />
        <EventTagsHide />
      </FatForm>
    </DisplayCollapse>
  );
};

export default PanelDisplay;
