import React from "react";
import styles from "./LegendDisplay.less";
import classNames from "classnames";
import { DisplayCollapse } from "../../Common";
import { useI18n } from "hooks";
import { FatForm } from "components";
import {
  LegendPosition,
  LegendStyle,
  LegendValue,
  LegendMarkStyle,
  LegendOrient,
  LegendText,
} from "./components";
import { When } from "react-if";

interface LegendDisplayProps {
  // 简单图例
  simpleLegend?: boolean;
}

// 图例
const LegendDisplay = (props: LegendDisplayProps) => {
  const { simpleLegend } = props;
  const i18n = useI18n();
  return (
    <DisplayCollapse
      title={i18n.text("block.config.legend.title")}
      defaultExpand={false}
    >
      <FatForm>
        <LegendPosition simpleLegend={simpleLegend} />
        <When condition={simpleLegend}>
          <LegendStyle />
          <LegendValue />
        </When>
        <LegendMarkStyle />
        <When condition={!simpleLegend}>
          <LegendOrient />
        </When>
        <LegendText />
      </FatForm>
    </DisplayCollapse>
  );
};

export default LegendDisplay;
