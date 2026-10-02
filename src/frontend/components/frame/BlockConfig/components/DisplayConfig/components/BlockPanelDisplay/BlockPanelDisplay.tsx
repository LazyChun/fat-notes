import React from "react";
import classNames from "classnames";
import styles from "./BlockPanelDisplay.less";
import { DisplayCollapse, PanelDisplay, BlockName } from "../Common";
import { useI18n } from "hooks";
import { FatForm } from "components";

// 块面板展示配置
const BlockPanelDisplay = () => {
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
        </FatForm>
      </DisplayCollapse>
      <PanelDisplay />
    </div>
  );
};

export default BlockPanelDisplay;
