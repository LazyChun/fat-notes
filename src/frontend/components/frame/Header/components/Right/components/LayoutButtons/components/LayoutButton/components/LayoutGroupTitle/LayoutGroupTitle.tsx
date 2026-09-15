import React from "react";
import styles from "./LayoutGroupTitle.less";
import classnames from "classnames";
import { useI18n } from "hooks";

interface LayoutGroupTitleProps {
  title: string;
}

const LayoutGroupTitle = (props: LayoutGroupTitleProps) => {
  const { title } = props;
  const i18n = useI18n();
  return <div className={classnames(styles.container)}>{i18n.text(title)}</div>;
};

export default LayoutGroupTitle;
