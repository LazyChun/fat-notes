import React from "react";
import styles from "./EtlDagDisplay.less";
import { FatForm } from "components";
import { useI18n } from "hooks";
import classNames from "classnames";
import {
  DisplayCollapse,
  PanelDisplay,
  RelateLabelDisplay,
  BlockName,
  AiMarksDisplay,
} from "../Common";
import { EtlToolBar, EtlFlowStyle, EtlFlowRunningStyle } from "./components";

// etl配置
const EtlDagDisplay = () => {
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
        </FatForm>
      </DisplayCollapse>
      <EtlToolBar />
      <EtlFlowStyle />
      <EtlFlowRunningStyle />
      <AiMarksDisplay />
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default EtlDagDisplay;
