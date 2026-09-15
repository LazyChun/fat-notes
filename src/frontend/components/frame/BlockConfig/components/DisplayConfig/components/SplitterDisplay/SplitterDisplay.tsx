import React from "react";
import styles from "./SplitterDisplay.less";
import classNames from "classnames";
import { useI18n } from "hooks";
import { DisplayCollapse, PanelDisplay, BlockName } from "../Common";
import { FatForm } from "components";
import { SplitterDirection, SplitterPanels, SplitterLazy } from "./components";

// 分割面板配置
const SplitterDisplay = () => {
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <SplitterDirection />
        </FatForm>
      </DisplayCollapse>
      <SplitterPanels />
      <DisplayCollapse title={i18n.text("block.display.performance")}>
        <FatForm>
          <SplitterLazy />
        </FatForm>
      </DisplayCollapse>
      <PanelDisplay />
    </div>
  );
};

export default SplitterDisplay;
