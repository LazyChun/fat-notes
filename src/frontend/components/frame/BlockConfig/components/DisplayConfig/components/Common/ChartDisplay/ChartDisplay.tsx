import React from "react";
import styles from "./ChartDisplay.less";

import { DisplayCollapse } from "../../Common";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { HideMetricName } from "./components";

interface ChartDisplayProps {
  noLegend?: boolean;
}

// 图表展示配置
const ChartDisplay = (props: ChartDisplayProps) => {
  const { noLegend } = props;
  const i18n = useI18n();
  return (
    <DisplayCollapse title={i18n.text("common.display")} defaultExpand={false}>
      <FatForm>
        <HideMetricName noLegend={noLegend} />
      </FatForm>
    </DisplayCollapse>
  );
};

export default ChartDisplay;
