import React from "react";
import styles from "./OutTag.less";
import { useI18n } from "hooks";
import { Icon, EllipsisText, Tip } from "components";
import { IconType } from "enums";

interface OutTagProps {
  outTag: { id: string; name: string; toEIds: string[] };
  onRemove: (ids: string[]) => void;
}

const OutTag = (props: OutTagProps) => {
  const { outTag, onRemove } = props;
  const i18n = useI18n();
  return (
    <div className={styles.container}>
      <div>
        <Tip type={"tooltip"} text={i18n.text("action.type.relate")}>
          <Icon size={16} type={IconType.CIRCUIT_BOARD} />
        </Tip>
      </div>
      <div className={styles.content}>
        <EllipsisText>{outTag?.name || "--"}</EllipsisText>
      </div>
      <Icon
        type={IconType.S_CLOSE}
        onClick={() => onRemove(outTag.toEIds)}
        button
        size={12}
      />
    </div>
  );
};

export default OutTag;
