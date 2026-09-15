import React from "react";
import { FlowRunningStyleDisplay } from "../../../Common";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const EtlFlowRunningStyle = () => {
  const dispatch = useAppDispatch();
  const runningStyle = useAppSelector(
    (state) =>
      state.blockEdit.currentBlock?.options?.etlDag?.flowStyle?.running
  );
  // 更新运行时样式
  const handleChange = (newRunningStyle: Block.FlowRunningStyle) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.etlDag.flowStyle.running",
        value: newRunningStyle,
      })
    );
  };
  return (
    <FlowRunningStyleDisplay
      runningStyleConf={runningStyle}
      onUpdateRunningStyle={handleChange}
    />
  );
};

export default EtlFlowRunningStyle;
