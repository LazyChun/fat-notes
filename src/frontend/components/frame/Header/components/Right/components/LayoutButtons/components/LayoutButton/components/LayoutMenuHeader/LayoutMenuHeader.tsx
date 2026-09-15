import React from "react";
import styles from "./LayoutMenuHeader.less";
import { useI18n } from "hooks";
import { Icon } from "components";
import { IconType } from "enums";

interface LayoutMenuHeaderProps {
  onClose: () => void;
}

const LayoutMenuHeader = (props: LayoutMenuHeaderProps) => {
  const { onClose } = props;
  const i18n = useI18n();
  return (
    <div className={styles.container}>
      <div></div>
      <div className={styles.title}>
        {i18n.text("common.header.layout.customize")}
      </div>
      <div className={styles.buttons}>
        <div className={styles.button}>
          <Icon size={16} type={IconType.DISCARD} />
        </div>
        <div className={styles.button} onClick={() => onClose()}>
          <Icon size={16} type={IconType.CLOSE} />
        </div>
      </div>
    </div>
  );
};

export default LayoutMenuHeader;
