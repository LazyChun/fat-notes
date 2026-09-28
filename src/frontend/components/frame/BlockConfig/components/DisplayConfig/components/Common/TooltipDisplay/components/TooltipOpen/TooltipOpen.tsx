import React from "react";
import classNames from "classnames";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { FatForm } from "components";
import styles from "./TooltipOpen.less";
import { Switch } from "antd";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

// 是否展示tooltip
const TooltipOpen = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  // 展示tooltip
  const showTooltip = useAppSelector(
    (state) => state.blockEdit.currentBlock?.commonOptions?.tooltip?.show
  );
  const handleShow = (v: boolean) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.tooltip.show",
        value: v,
      })
    );
  };
  return (
    <DisplayBox className={classNames(styles.container)}>
      <FatForm.Item
        label={
          <DisplayHighLight>{i18n.text("common.display")}</DisplayHighLight>
        }
      >
        <Switch checked={showTooltip} onChange={(e) => handleShow(e)} />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default TooltipOpen;
