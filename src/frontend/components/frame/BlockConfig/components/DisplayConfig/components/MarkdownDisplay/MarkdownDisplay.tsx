import React from "react";
import classNames from "classnames";
import styles from "./MarkdownDisplay.less";
import {
  DisplayCollapse,
  PanelDisplay,
  RelateLabelDisplay,
  BlockName,
} from "../Common";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { MarkdownFont, MarkdownOptions, MarkdownContent } from "./components";

const MarkdownDisplay = () => {
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm>
          <BlockName />
          <MarkdownFont />
          <MarkdownOptions />
        </FatForm>
      </DisplayCollapse>
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default MarkdownDisplay;
