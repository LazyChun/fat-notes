import React from "react";
import styles from "./SettingsCatalogItem.less";
import classNames from "classnames";
import { useI18n } from "hooks";

interface SettingsCatalogItemProps {
  titleId: string;
}

const SettingsCatalogItem = (props: SettingsCatalogItemProps) => {
  const { titleId } = props;
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <div title={i18n.text(titleId)} className={classNames(styles.name)}>
        {i18n.text(titleId)}
      </div>
    </div>
  );
};

export default SettingsCatalogItem;

