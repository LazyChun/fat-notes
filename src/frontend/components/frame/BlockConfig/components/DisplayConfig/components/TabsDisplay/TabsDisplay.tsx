import React from "react";
import styles from "./TabsDisplay.less";
import { useI18n } from "hooks";
import {
  DisplayCollapse,
  PanelDisplay,
  RelateLabelDisplay,
  BlockName,
} from "../Common";
import { FatForm } from "components";
import classNames from "classnames";
import {
  TabItems,
  TabsCentered,
  TabsPerformance,
  TabsPosition,
  TabsSize,
  TabsType,
} from "./components";

const TabsDisplay = () => {
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <TabsPosition />
          <TabsSize />
          <TabsType />
          <TabsCentered />
        </FatForm>
      </DisplayCollapse>
      <TabItems />
      <TabsPerformance />
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default TabsDisplay;
