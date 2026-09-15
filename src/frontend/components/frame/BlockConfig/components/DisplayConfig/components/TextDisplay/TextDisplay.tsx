import React from "react";
import classNames from "classnames";
import styles from "./TextDisplay.less";
import { DisplayCollapse, PanelDisplay, RelateLabelDisplay } from "../Common";
import { FatForm } from "components";
import { useI18n } from "hooks";
import {
  TextFont,
  TextBackgroundColor,
  TextAlign,
  TextContent,
  TextHightLight,
  AutoNewline,
} from "./components";

const TextDisplay = () => {
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm>
          <TextFont />
          {/* <TextBackgroundColor /> */}
          <TextAlign />
          <AutoNewline />
          <TextHightLight />
        </FatForm>
      </DisplayCollapse>
      <RelateLabelDisplay />
      <PanelDisplay />
      <DisplayCollapse title={i18n.text("block.text.config.display.content")}>
        <TextContent />
      </DisplayCollapse>
    </div>
  );
};

export default TextDisplay;
