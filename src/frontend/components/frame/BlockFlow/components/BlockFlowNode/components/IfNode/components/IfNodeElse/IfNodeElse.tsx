import React from "react";
import styles from "./IfNodeElse.less";

const IfNodeElse = () => {
  return (
    <div className={styles.container}>
      <div className={styles.branchLabel}>否则</div>
      <div className={styles.elseBox}></div>
    </div>
  );
};

export default IfNodeElse;
