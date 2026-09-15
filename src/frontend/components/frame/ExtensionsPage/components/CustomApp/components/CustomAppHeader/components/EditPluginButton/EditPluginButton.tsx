import React from "react";
import styles from "./EditPluginButton.less";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";

interface EditPluginButtonProps {
  onClick: () => void;
}

const EditPluginButton: React.FC<EditPluginButtonProps> = (props) => {
  const { onClick } = props;
  const i18n = useI18n();
  return (
    <span className={styles.trigger}>
      <Tip placement={"bottom"} hideArrow text={i18n.text("common.edit")}>
        <Icon onClick={onClick} size={16} button type={IconType.EDIT} />
      </Tip>
    </span>
  );
};

export default EditPluginButton;
