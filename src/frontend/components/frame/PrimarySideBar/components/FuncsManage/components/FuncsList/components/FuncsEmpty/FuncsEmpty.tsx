import React from "react";
import { useI18n } from "hooks";
import styles from "./FuncsEmpty.less";

interface FuncsEmptyProps {
  kind: "data" | "search";
}

const FuncsEmpty = (props: FuncsEmptyProps) => {
  const { kind } = props;
  const i18n = useI18n();
  const description =
    kind === "search"
      ? i18n.text("common.search.empty")
      : i18n.text("common.data.empty.now");

  return (
    <div className={styles.empty}>
      <div className={styles.stage}>
        {kind === "search" ? (
          <div className={styles.searchMascot}>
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
              <span className={styles.smile} />
            </div>
            <span className={styles.handle} />
          </div>
        ) : (
          <div className={styles.dataMascot}>
            <span className={styles.paper} />
            <span className={styles.lid} />
            <div className={styles.box}>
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
            <span className={styles.spark} />
          </div>
        )}
        <span className={styles.shadow} />
      </div>
      <div className={styles.desc}>{description}</div>
    </div>
  );
};

export default FuncsEmpty;
