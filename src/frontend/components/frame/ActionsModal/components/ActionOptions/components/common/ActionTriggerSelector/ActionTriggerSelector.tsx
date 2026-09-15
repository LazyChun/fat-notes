import React, { useEffect, useMemo } from "react";
import styles from "./ActionTriggerSelector.less";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { Select } from "antd";
import { useAppSelector } from "reducers/store";
import { head } from "lodash";

interface ActionTriggerSelectorProps {
  action: Block.Action;
  onUpdateTrigger: (t: string) => void;
}

const ActionTriggerSelector = (props: ActionTriggerSelectorProps) => {
  const { onUpdateTrigger, action } = props;
  const i18n = useI18n();
  const { currentBlock, allTriggers } = useAppSelector(
    (state) => state.blockAction
  );
  const triggers = useMemo(() => {
    return allTriggers.filter((t) => t.blockType === currentBlock?.type);
  }, [currentBlock.type, allTriggers]);
  useEffect(() => {
    if (action && !action.trigger && head(triggers)) {
      onUpdateTrigger(head(triggers)?.trigger);
    }
  }, [action, triggers]);
  return (
    <FatForm.Item label={i18n.text("action.trigger.title")}>
      <Select
        style={{ width: 240 }}
        value={action?.trigger}
        onSelect={(v) => onUpdateTrigger(v)}
      >
        {triggers.map((item) => {
          return (
            <Select.Option key={item.trigger} value={item.trigger}>
              {i18n.text("action.trigger.type." + item.trigger)}
            </Select.Option>
          );
        })}
      </Select>
    </FatForm.Item>
  );
};

export default ActionTriggerSelector;
