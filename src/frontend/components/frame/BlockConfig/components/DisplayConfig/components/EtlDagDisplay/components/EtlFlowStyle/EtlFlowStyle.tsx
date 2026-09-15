import React from "react";
import { FlowStyleDisplay } from "../../../Common";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const EtlFlowStyle = () => {
  const dispatch = useAppDispatch();
  const flowStyle = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.etlDag?.flowStyle
  );
  // 更新背景色
  const handleChange = (newFlowStyle: Block.FlowStyle) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.etlDag.flowStyle",
        value: newFlowStyle,
      })
    );
  };
  return (
    <FlowStyleDisplay
      flowStyleConf={flowStyle}
      flowStylePath={"etlDag.flowStyle"}
      onUpdateFlowStyle={handleChange}
    />
  );
};

export default EtlFlowStyle;
