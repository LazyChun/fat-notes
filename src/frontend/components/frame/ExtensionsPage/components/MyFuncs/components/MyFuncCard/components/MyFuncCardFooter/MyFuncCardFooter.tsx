import React from "react";
import styles from "../../MyFuncCard.less";
import { useI18n } from "hooks";

interface MyFuncCardFooterProps {
  funcId?: string;
  lastUpdatedTime?: string;
  createTime?: string;
}

const MyFuncCardFooter: React.FC<MyFuncCardFooterProps> = (props) => {
  const { lastUpdatedTime, createTime } = props;
  const i18n = useI18n();

  return (
    <div className={styles.cardFooter}>
      <span>
        {i18n.text("extensions.myFuncs.lastUpdatedTime")}:{" "}
        {lastUpdatedTime || createTime || "-"}
      </span>
    </div>
  );
};

export default MyFuncCardFooter;
