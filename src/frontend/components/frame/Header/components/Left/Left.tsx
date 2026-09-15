import React from "react";
import classNames from "classnames";
import styles from "./Left.less";
import { useI18n } from "hooks";
import { Icon } from "components";
import { IconType } from "enums";
import { Menus } from "./components";

interface LeftProps {}

const Left = () => {
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <Icon type={IconType.LOGO}></Icon>
      <Menus />
    </div>
  );
};

export default Left;
