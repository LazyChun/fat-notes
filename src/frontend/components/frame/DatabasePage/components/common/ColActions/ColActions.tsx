import React from "react";
import classNames from "classnames";
import styles from "./ColActions.less";
import { Tip } from "components";
import { useI18n } from "hooks";
import { PlusOutlined } from "@ant-design/icons";

interface ColActionsProps {
  onAdd?: () => void;
}

const ColActions = (props: ColActionsProps) => {
  const { onAdd } = props;
  const i18n = useI18n();
  return (
    <div onClick={() => onAdd?.()} className={classNames(styles.container)}>
      <Tip text={i18n.text("block.dbSource.addCol")}>
        <PlusOutlined size={12} className={styles.icon} />
      </Tip>
    </div>
  );
};

export default ColActions;
