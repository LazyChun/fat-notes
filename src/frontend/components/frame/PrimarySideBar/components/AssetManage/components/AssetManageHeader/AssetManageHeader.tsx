import React from "react";
import styles from "./AssetManageHeader.less";
import { useI18n } from "hooks";
import { Icon, Tip } from "components";
import { IconType } from "enums";

interface AssetManageHeaderProps {
  onCreate: () => void;
}

const AssetManageHeader = (props: AssetManageHeaderProps) => {
  const { onCreate } = props;
  const i18n = useI18n();

  return (
    <div className={styles.header}>
      <span className={styles.title}>
        {i18n.text("common.main.menu.asset.hint")}
      </span>
      <div className={styles.actions}>
        <div className={styles.actionBtn}>
          <Tip
            type={"tooltip"}
            title={i18n.text("common.main.menu.asset.create.hint")}
          >
            <Icon
              button
              size={16}
              onClick={() => onCreate()}
              type={IconType.ADD}
            />
          </Tip>
        </div>
      </div>
    </div>
  );
};

export default AssetManageHeader;
