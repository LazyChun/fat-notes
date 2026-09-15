import React from "react";
import classNames from "classnames";
import styles from "./DbSourceDisplay.less";
import {
  DisplayCollapse,
  PanelDisplay,
  BlockName,
} from "../Common";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import {
  TabsPosition,
  DbSourceName,
  DbStorePath,
  DbSelector,
} from "./components";
import { Switch, Case, When } from "react-if";

const DbSourceDisplay = () => {
  const i18n = useI18n();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const dbItems = useAppSelector((state) => state.db.items);
  const dbItem = dbItems.find(
    (dbItem) => dbItem.id === currentBlock.options?.dbSource?.dsInfo?.dbId,
  );
  const dbType = dbItem?.dbType;
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <TabsPosition />
        </FatForm>
      </DisplayCollapse>
      <DisplayCollapse
        title={i18n.text("block.config.display.dbSource.title")}
      >
        <FatForm style={{ marginTop: 16 }}>
          <DbSelector />
          <DbSourceName />
          <When condition={dbType == "fatsql"}>
            <DbStorePath />
          </When>
        </FatForm>
      </DisplayCollapse>
      <PanelDisplay />
    </div>
  );
};

export default DbSourceDisplay;
