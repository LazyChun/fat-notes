import React from "react";
import styles from "./RunLogBtn.less";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";

interface RunLogBtnProps {
  color?: string;
  onClick?: (e: React.MouseEvent) => void;
}

const RunLogBtn = (props: RunLogBtnProps) => {
  const { onClick, color } = props;
  const i18n = useI18n();
  const hoverBg = "rgba(0, 0, 0, 0.1)";
  return (
    <div className={styles.container} onClick={onClick}>
      <Tip text={i18n.text("block.flow.action.btn.log.hint")}>
        <Icon
          hoverBgColor={hoverBg}
          button
          size={20}
          type={IconType.INFO}
          style={{ color }}
        />
      </Tip>
    </div>
  );
};

export default RunLogBtn;
