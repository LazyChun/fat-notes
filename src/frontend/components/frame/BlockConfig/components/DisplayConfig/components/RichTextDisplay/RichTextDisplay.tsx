import React from "react";
import classNames from "classnames";
import styles from "./RichTextDisplay.less";
import {
  DisplayCollapse,
  PanelDisplay,
  RelateLabelDisplay,
  BlockName,
} from "../Common";
import { FatForm } from "components";
import { useI18n } from "hooks";

const RichTextDisplay = () => {
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm>
          <BlockName />
        </FatForm>
      </DisplayCollapse>
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default RichTextDisplay;
