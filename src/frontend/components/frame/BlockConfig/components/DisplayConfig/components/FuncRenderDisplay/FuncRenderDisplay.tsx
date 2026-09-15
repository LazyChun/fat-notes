import React from "react";
import classNames from "classnames";
import styles from "./FuncRenderDisplay.less";
import { DisplayCollapse, PanelDisplay, BlockName } from "../Common";
import { FatForm } from "components";
import { useI18n } from "hooks";

const FuncRenderDisplay = () => {
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.funcRender.config.basic")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
        </FatForm>
      </DisplayCollapse>
      <PanelDisplay />
    </div>
  );
};

export default FuncRenderDisplay;
