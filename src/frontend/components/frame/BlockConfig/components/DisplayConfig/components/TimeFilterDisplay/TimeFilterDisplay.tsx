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
import styles from "./TimeFilterDisplay.less";

const TimeFilterDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const timeFilter = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.timeFilter,
  );

  const updateTimeFilter = (patch: Partial<BlockOptions.TimeFilter>) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.timeFilter",
        value: {
          relativeTime: "-1h",
          ...timeFilter,
          ...patch,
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
                {i18n.text("block.timeFilter.config.autoRefresh")}
              </DisplayHighLight>
            }
          >
            <Switch
              size="small"
              checked={!!timeFilter?.showAutoRefresh}
              onChange={(checked) =>
                updateTimeFilter({ showAutoRefresh: checked })
              }
            />
          </FatForm.Item>
          <FatForm.Item
            colon={false}
            label={
              <DisplayHighLight>
                {i18n.text("block.timeFilter.config.manualRefresh")}
              </DisplayHighLight>
            }
          >
            <Switch
              size="small"
              checked={!!timeFilter?.showManualRefresh}
              onChange={(checked) =>
                updateTimeFilter({ showManualRefresh: checked })
              }
            />
          </FatForm.Item>
        </FatForm>
      </DisplayCollapse>
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default TimeFilterDisplay;
