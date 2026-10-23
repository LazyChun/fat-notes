import React from "react";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onSetAddBlockContext, onShowAdd } from "reducers/block/blockEditSlice";

// 添加组件
const AddBlock = () => {
  // 国际化
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const previewMode = useAppSelector((state) => state.settings.previewMode);
  // 展示添加组件Sidebar
  const handleShowAddBlockSidebar = () => {
    dispatch(onSetAddBlockContext(undefined));
    dispatch(onShowAdd(true));
  };
  if (previewMode) {
    return null;
  }
  return (
    <Tip
      placement={"bottom"}
      hideArrow
      text={i18n.text("workbench.tabs.addBlock.hit")}
    >
      <Icon
        onClick={() => handleShowAddBlockSidebar()}
        size={16}
        button
        type={IconType.ADD}
      />
    </Tip>
  );
};

export default AddBlock;
