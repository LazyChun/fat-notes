import React from "react";
import styles from "./DrillAction.less";
import { ActionTriggerSelector } from "../common";
import { DrillDimensions } from "./components";

interface DrillActionProps {
  action: Block.Action;
  onUpdateValue: (
    key: string,
    value: object | null | string | undefined | number
  ) => void;
}

// 下钻事件配置
const DrillAction = (props: DrillActionProps) => {
  const { action, onUpdateValue } = props;
  const handleUpdateDrill = (
    key: keyof Block.DrillPayload,
    value: string | string[]
  ) => {
    const drillPayload = action.drill;
    onUpdateValue("drill", { ...drillPayload, [key]: value });
  };
  return (
    <div className={styles.container}>
      <ActionTriggerSelector
        action={action}
        onUpdateTrigger={(t) => onUpdateValue("trigger", t)}
      />
      <DrillDimensions
        action={action}
        onSelectDimensions={(v) => handleUpdateDrill("dimensions", v)}
      />
    </div>
  );
};

export default DrillAction;
