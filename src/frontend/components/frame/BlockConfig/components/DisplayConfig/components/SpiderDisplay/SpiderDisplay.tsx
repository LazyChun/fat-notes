import React from "react";
import styles from "./SpiderDisplay.less";
import { useI18n } from "hooks";
import { FatForm } from "components";
import classNames from "classnames";
import { DisplayCollapse, PanelDisplay, BlockName } from "../Common";

// 排行卡片样式配置
const SpiderDisplay = () => {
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

export default SpiderDisplay;
