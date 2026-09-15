import React from "react";
import styles from "./LogConent.less";
import { EllipsisText } from "components";
import { useI18n } from "hooks";

const LogContent = (props: { content: string }) => {
  const { content } = props;
  const i18n = useI18n();
  return (
    <div className={styles.container}>
      <div className={styles.label}>
        {i18n.text("block.flow.node.config.log.content.title")}
      </div>
      <div className={styles.content}>
        <EllipsisText>{content}</EllipsisText>
      </div>
    </div>
  );
};

export default LogContent;
