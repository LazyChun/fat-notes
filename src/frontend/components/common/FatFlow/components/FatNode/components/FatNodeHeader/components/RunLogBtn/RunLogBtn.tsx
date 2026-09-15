import React from "react";
import styles from "./RunLogBtn.less";
import { Icon } from "components";
import { IconType } from "enums";
import { Tip } from "components";

interface RunLogBtnProps {
  color?: string;
  onClick?: (e: React.MouseEvent) => void;
  i18n: { locale: string; text: (key: string) => string };
}

const RunLogBtn = (props: RunLogBtnProps) => {
  const { onClick, color, i18n } = props;
  const hoverBg = "rgba(0, 0, 0, 0.1)";
  return (
    <div
      className={styles.container}
      onClick={onClick}
      data-prevent-node-click="true"
    >
      <Tip text={i18n.text("block.flow.action.btn.log.hint")}>
        <Icon
          hoverBgColor={hoverBg}
          button
          noStopPropagation={true}
          type={IconType.INFO}
          style={{ color }}
        />
      </Tip>
    </div>
  );
};

export default RunLogBtn;
