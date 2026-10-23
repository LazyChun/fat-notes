import React from "react";
import classNames from "classnames";
import { Switch } from "antd";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import {
  BlockName,
  DisplayCollapse,
  DisplayHighLight,
  PanelDisplay,
  RelateLabelDisplay,
} from "../Common";
import styles from "./FilterDisplay.less";

const FilterDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const filterConf = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.filter,
  );

  const updateShowClear = (checked: boolean) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.filter",
        value: {
          applyMode: "instant",
          fields: [],
          ...filterConf,
          showClear: checked,
        },
      }),
    );
  };

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <FatForm.Item
            colon={false}
            label={
              <DisplayHighLight>
                {i18n.text("block.filter.config.showClear")}
              </DisplayHighLight>
            }
          >
            <Switch
              size="small"
              checked={filterConf?.showClear !== false}
              onChange={updateShowClear}
            />
          </FatForm.Item>
        </FatForm>
      </DisplayCollapse>
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default FilterDisplay;
