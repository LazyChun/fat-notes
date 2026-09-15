import React from "react";
import styles from "./LinkAction.less";
import { LinkType, LinkWay, LinkTargetSelector } from "./components";
import { ActionTriggerSelector, UsableDimensions } from "../common";
import { useI18n } from "hooks";

interface LinkActionProps {
  action: Block.Action;
  onUpdateValue: (
    key: keyof Block.Action,
    value: object | null | string | undefined | number
  ) => void;
}

// 调整配置
const LinkAction = (props: LinkActionProps) => {
  const { action, onUpdateValue } = props;
  const i18n = useI18n();
  const handleUpdateLink = (key: keyof Block.LinkPayload, value: string) => {
    const linkPayload = action.link;
    onUpdateValue("link", { ...linkPayload, [key]: value });
  };
  const handleUpdateLinkParams = (params: {
    [key: string]: string | Block.ActionUrlDimensionParam[];
  }) => {
    const linkPayload = action.link;
    onUpdateValue("link", { ...linkPayload, ...params });
  };
  return (
    <div className={styles.container}>
      <ActionTriggerSelector
        action={action}
        onUpdateTrigger={(t) => onUpdateValue("trigger", t)}
      />
      <LinkType
        linkType={action.link?.type}
        onSelectType={(v) => handleUpdateLink("type", v)}
      />

      <UsableDimensions title={i18n.text("action.link.params.tilte")} />
      <LinkTargetSelector
        action={action}
        onUpdateLink={handleUpdateLink}
        onUpdateLinkParams={handleUpdateLinkParams}
      />
      <LinkWay
        displayWay={action.link?.displayWay}
        onSelectDisplayWay={(v) => handleUpdateLink("displayWay", v)}
      />
    </div>
  );
};

export default LinkAction;
