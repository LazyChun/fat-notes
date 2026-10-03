import React, { useEffect, useMemo, useState } from "react";
import styles from "./ActionTriggerSelector.less";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { Select } from "antd";
import { useAppSelector } from "reducers/store";
import { head } from "lodash";
import { getBlockType, subscribe } from "@/pluginSdk/registry";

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
  const [registryVersion, setRegistryVersion] = useState(0);
  useEffect(() => {
    const disposable = subscribe(() => setRegistryVersion((v) => v + 1));
    return () => disposable.dispose();
  }, []);
  const triggers = useMemo(() => {
    const fromApi = allTriggers.filter(
      (t) => t.blockType === currentBlock?.type,
    );
    const registered = getBlockType(currentBlock?.type)?.triggers || [];
    const extras = registered
      .map((item) => {
        if (typeof item === "string") {
          return { trigger: item, title: "" };
        }
        return { trigger: item.id, title: item.title || "" };
      })
      .filter((item) => !!item.trigger);
    const merged = fromApi.map((item) => ({
      trigger: item.trigger,
      title: "",
    }));
    extras.forEach((item) => {
      if (!merged.some((existed) => existed.trigger === item.trigger)) {
        merged.push(item);
      }
    });
    return merged;
  }, [currentBlock?.type, allTriggers, registryVersion]);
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
              {item.title || i18n.text("action.trigger.type." + item.trigger)}
            </Select.Option>
          );
        })}
      </Select>
    </FatForm.Item>
  );
};

export default ActionTriggerSelector;
