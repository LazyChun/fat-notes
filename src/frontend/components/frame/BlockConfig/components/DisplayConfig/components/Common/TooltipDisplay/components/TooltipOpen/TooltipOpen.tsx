import React from "react";
import classNames from "classnames";
import { useI18n } from "hooks";
import {
  DisplayBox,
  DisplayHighLight,
  useEditTargetUpdate,
  useEditTargetValue,
} from "../../../../Common";
import { FatForm } from "components";
import styles from "./TooltipOpen.less";
import { Switch } from "antd";

// 是否展示tooltip
const TooltipOpen = () => {
  const i18n = useI18n();
  const update = useEditTargetUpdate();
  // 展示tooltip
  const showTooltip = useEditTargetValue(
    (block) => block?.commonOptions?.tooltip?.show
  );
  const handleShow = (v: boolean) => {
    update("commonOptions.tooltip.show", v);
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
