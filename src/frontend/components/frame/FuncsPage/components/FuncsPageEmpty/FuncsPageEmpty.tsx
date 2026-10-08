import React from "react";
import classNames from "classnames";
import { useI18n } from "hooks";
import styles from "./FuncsPageEmpty.less";

const FuncsPageEmpty = () => {
  const i18n = useI18n();

  return (
    <div className={styles.empty}>
      <div className={styles.stage}>
        <span className={styles.note} />
        <span className={classNames(styles.note, styles.noteRight)} />
        <div className={styles.dancer}>
          <div className={styles.head}>
            <div className={styles.ponytail} />
            <div className={styles.hair} />
            <div className={styles.face}>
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
          </div>
          <div className={styles.torso}>
            <div className={styles.shirt} />
          </div>
          <div className={classNames(styles.arm, styles.armLeft)}>
            <div className={styles.sleeve} />
            <div className={styles.forearm} />
          </div>
          <div className={classNames(styles.arm, styles.armRight)}>
            <div className={styles.sleeve} />
            <div className={styles.forearm} />
          </div>
          <div className={styles.legs}>
            <div className={classNames(styles.leg, styles.legLeft)}>
              <div className={styles.shoe} />
            </div>
            <div className={classNames(styles.leg, styles.legRight)}>
              <div className={styles.shoe} />
            </div>
          </div>
        </div>
        <div className={styles.shadow} />
      </div>
      <div className={styles.desc}>{i18n.text("funcs.page.empty")}</div>
    </div>
  );
};

export default FuncsPageEmpty;
