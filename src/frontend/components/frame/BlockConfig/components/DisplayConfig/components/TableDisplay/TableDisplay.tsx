import React from "react";
import styles from "./TableDisplay.less";
import classNames from "classnames";
import { useI18n } from "hooks";
import {
  DisplayCollapse,
  PanelDisplay,
  RelateLabelDisplay,
  BlockName,
  QueryFormatsDisplay,
} from "../Common";
import { FatForm } from "components";
import { TablePaging, TableCols } from "./components";

// 列表展示组件
const TableDisplay = () => {
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
        </FatForm>
      </DisplayCollapse>
      <TablePaging />
      <QueryFormatsDisplay />
      <TableCols />
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default TableDisplay;
