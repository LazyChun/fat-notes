import React from "react";
import { FlowToolbarDisplay } from "../../../Common";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const EtlToolBar = () => {
  const dispatch = useAppDispatch();
  const toolbar = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.etlDag?.toolbar
  );
  // 更新背景色
  const handleChange = (newToolbar: Block.FlowToolbar) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.etlDag.toolbar",
        value: newToolbar,
      })
    );
  };
  return (
    <FlowToolbarDisplay
      toolbarConf={toolbar}
      toobarPath={"etlDag.toolbar"}
      onUpdateToolbar={handleChange}
    />
  );
};

export default EtlToolBar;
