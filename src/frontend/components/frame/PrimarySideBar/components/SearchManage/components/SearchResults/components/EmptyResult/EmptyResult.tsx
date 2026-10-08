import React from "react";
import { useI18n } from "hooks";
import styles from "./EmptyResult.less";

const EmptyResult = () => {
  const i18n = useI18n();

  return (
    <div className={styles.empty}>
      <div className={styles.stage}>
        <div className={styles.mascot}>
          <div className={styles.bubble}>?</div>
          <div className={styles.lens}>
            <span className={styles.shine} />
            <span className={styles.eyeLeft}>
              <span className={styles.pupil} />
            </span>
            <span className={styles.eyeRight}>
              <span className={styles.pupil} />
            </span>
            <span className={styles.blushLeft} />
            <span className={styles.blushRight} />
            <span className={styles.mouth} />
          </div>
          <span className={styles.handle} />
        </div>
        <span className={styles.shadow} />
      </div>
      <div className={styles.desc}>{i18n.text("search.empty")}</div>
    </div>
  );
};

export default EmptyResult;
