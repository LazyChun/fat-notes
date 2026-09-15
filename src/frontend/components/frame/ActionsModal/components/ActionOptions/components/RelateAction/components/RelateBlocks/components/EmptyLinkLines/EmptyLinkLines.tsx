import React from "react";
import styles from "./EmptyLinkLines.less";
import { useI18n } from "hooks";

const EmptyLinkLines = () => {
  const i18n = useI18n();
  return (
    <div className={styles.container}>
      <span>{i18n.text("action.relate.linkLines.empty.hint")}</span>
    </div>
  );
};

export default EmptyLinkLines;
