import React from "react";
import styles from "./RelateAction.less";
import { ActionTriggerSelector, UsableDimensions } from "../common";
import { useI18n } from "hooks";
import { RelateBlocks } from "./components";

interface RelateActionProps {
  action: Block.Action;
  onUpdateValue: (
    key: keyof Block.Action,
    value: object | null | string | undefined | number
  ) => void;
}

// 关联事件
const RelateAction = (props: RelateActionProps) => {
  const { action, onUpdateValue } = props;
  const i18n = useI18n();
  const handleUpdateRelate = (
    key: keyof Block.RelatePayload,
    value: string
  ) => {
    const relatePayload = action.relate;
    onUpdateValue("relate", { ...relatePayload, [key]: value });
  };
  return (
    <div className={styles.container}>
      <ActionTriggerSelector
        action={action}
        onUpdateTrigger={(t) => onUpdateValue("trigger", t)}
      />
      <UsableDimensions
        title={i18n.text(
          action.actionId === "filter"
            ? "action.filter.params.title"
            : "action.relate.params.title",
        )}
      />
      <RelateBlocks action={action} onUpdateRelate={handleUpdateRelate} />
    </div>
  );
};

export default RelateAction;
