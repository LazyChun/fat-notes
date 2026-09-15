import React from "react";
import styles from "./ActionsAfterDone.less";
import { DelayAfterAction } from "./components";
import { FlowCollapse } from "../";
import { useI18n } from "hooks";

interface ActionsAfterDoneProps {
  children?: React.ReactNode;
}

const ActionsAfterDone = (props: ActionsAfterDoneProps) => {
  const { children } = props;
  const i18n = useI18n();
  return (
    <FlowCollapse
      title={i18n.text("block.flow.node.common.actionsAfterDone")}
      clazzName={styles.container}
      defaultExpand={false}
    >
      {children}
      <DelayAfterAction />
    </FlowCollapse>
  );
};

export default ActionsAfterDone;
