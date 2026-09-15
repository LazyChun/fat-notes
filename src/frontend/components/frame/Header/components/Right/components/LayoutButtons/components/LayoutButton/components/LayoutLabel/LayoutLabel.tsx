import React from "react";
import classnames from "classnames";
import styles from "./LayoutLabel.less";
import { useI18n } from "hooks";
import { IconType } from "enums";
import { Icon } from "components";

interface LayoutLabelProps {
  text?: string;
  iconType: IconType;
  showed?: boolean;
}

const LayoutLabel = (props: LayoutLabelProps) => {
  const { text, iconType, showed } = props;
  const i18n = useI18n();
  return (
    <div className={classnames(styles.container)}>
      <Icon size={16} type={iconType} />
      <div>{i18n.text(text)}</div>
      {showed ? <Icon size={16} type={IconType.CHECK} /> : null}
    </div>
  );
};

export default LayoutLabel;
