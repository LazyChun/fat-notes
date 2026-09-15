import React from "react";
import styles from "./ScreenTaskDisplay.less";
import { FatForm } from "components";
import { useI18n } from "hooks";
import classNames from "classnames";
import {
  DisplayCollapse,
  PanelDisplay,
  RelateLabelDisplay,
  BlockName,
  FlowToolbarDisplay,
  FlowStyleDisplay,
  FlowRunningStyleDisplay,
  AiMarksDisplay,
} from "../Common";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

// 屏幕任务配置
const ScreenTaskDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const toolbar = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.screenTask?.toolbar,
  );
  const flowStyle = useAppSelector(
    (state) =>
      state.blockEdit.currentBlock?.options?.screenTask?.flowStyle,
  );
  const runningStyle = useAppSelector(
    (state) =>
      state.blockEdit.currentBlock?.options?.screenTask?.flowStyle
        ?.running,
  );
  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
        </FatForm>
      </DisplayCollapse>
      {toolbar && (
        <FlowToolbarDisplay
          toolbarConf={toolbar}
          toobarPath={"screenTask.toolbar"}
          onUpdateToolbar={(newToolbar) => {
            dispatch(
              onUpdateEditBlock({
                path: "options.screenTask.toolbar",
                value: newToolbar,
              }),
            );
          }}
        />
      )}
      {flowStyle && (
        <FlowStyleDisplay
          flowStyleConf={flowStyle}
          flowStylePath={"screenTask.flowStyle"}
          onUpdateFlowStyle={(newFlowStyle) => {
            dispatch(
              onUpdateEditBlock({
                path: "options.screenTask.flowStyle",
                value: newFlowStyle,
              }),
            );
          }}
        />
      )}
      {runningStyle && (
        <FlowRunningStyleDisplay
          runningStyleConf={runningStyle}
          onUpdateRunningStyle={(newRunningStyle) => {
            dispatch(
              onUpdateEditBlock({
                path: "options.screenTask.flowStyle.running",
                value: newRunningStyle,
              }),
            );
          }}
        />
      )}
      <AiMarksDisplay />
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default ScreenTaskDisplay;
