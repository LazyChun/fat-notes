import React from "react";
import styles from "./IFrameDisplay.less";
import { useI18n } from "hooks";
import { FatForm } from "components";
import classNames from "classnames";
import {
  DisplayCollapse,
  PanelDisplay,
  RelateLabelDisplay,
  BlockName,
} from "../Common";

// iframe卡片配置
const IFrameDisplay = () => {
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
        </FatForm>
      </DisplayCollapse>
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default IFrameDisplay;
