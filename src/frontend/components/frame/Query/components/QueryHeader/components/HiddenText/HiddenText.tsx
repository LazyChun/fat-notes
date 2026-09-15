import React, { useContext } from "react";
import styles from "./HiddenText.less";
import classNames from "classnames";
import { QueryContext } from "../../../query";
import { useI18n } from "hooks";

const HiddenText = () => {
  const { query } = useContext(QueryContext);
  const i18n = useI18n();
  if (query.show) {
    return null;
  }
  return (
    <div className={classNames(styles.container)}>
      {i18n.text("query.show.hide.text")}
    </div>
  );
};

export default HiddenText;
