import React from "react";
import classnames from "classnames";
import styles from "./LayoutStatus.less";
import { Icon } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";

interface LayoutStatusProps {
  showed?: boolean;
}

// 布局状态
const LayoutStatus = (props: LayoutStatusProps) => {
  const { showed } = props;
  const i18n = useI18n();
  return (
    <div className={classnames(styles.container)}>
      <div>{i18n.text("common.header.layout.visible")}</div>
      {showed ? (
        <Icon size={16} type={IconType.EYE} />
      ) : (
        <Icon size={16} type={IconType.EYE_CLOSED} />
      )}
    </div>
  );
};
export default LayoutStatus;
