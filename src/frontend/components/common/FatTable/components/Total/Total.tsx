import React from "react";
import styles from "./Total.less";
import { useI18n } from "hooks";

interface TotalProps {
  total: number;
}

const Total = (props: TotalProps) => {
  const { total } = props;
  const i18n = useI18n();
  return (
    <div className={styles.container}>
      {i18n.text("common.item", { total: String(total) })}
    </div>
  );
};

export default Total;
