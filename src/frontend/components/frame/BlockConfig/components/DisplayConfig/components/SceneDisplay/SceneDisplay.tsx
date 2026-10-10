import React from "react";
import styles from "./SceneDisplay.less";
import classNames from "classnames";
import { useI18n } from "hooks";
import {
  DisplayCollapse,
  PanelDisplay,
  RelateLabelDisplay,
  BlockName,
} from "../Common";
import { FatForm } from "components";
import { SceneInitPage, SceneNavigator, ScenePageItems } from "./components";

// 场景配置
const SceneDisplay = () => {
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <SceneInitPage />
          <SceneNavigator />
        </FatForm>
      </DisplayCollapse>
      <ScenePageItems />
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default SceneDisplay;
