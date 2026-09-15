import React from "react";
import styles from "./InTag.less";
import { Icon, EllipsisText, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";

interface InTagProps {
  inTag: { id: string; name: string };
  onRemove: (ids: string[]) => void;
}

const InTag = (props: InTagProps) => {
  const { inTag, onRemove } = props;
  const i18n = useI18n();
  return (
    <div className={styles.container}>
      <div>
        <Tip type={"tooltip"} text={i18n.text("action.type.relate")}>
          <Icon size={16} type={IconType.CIRCUIT_BOARD} />
        </Tip>
      </div>
      <div className={styles.content}>
        <EllipsisText>{inTag?.name || "--"}</EllipsisText>
      </div>
      <Icon
        type={IconType.S_CLOSE}
        onClick={() => onRemove([inTag.id])}
        button
        size={12}
      />
    </div>
  );
};

export default InTag;
