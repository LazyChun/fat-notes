import React from "react";
import classNames from "classnames";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import { onCreateNew } from "reducers/frame/workSlice";
import styles from "./EmptyHint.less";

// 无面板时的空提示
const EmptyHint = () => {
  const dispatch = useAppDispatch();
  const i18n = useI18n();

  const handleCreate = () => {
    dispatch(onCreateNew());
  };

  return (
    <div className={styles.container} onDoubleClick={handleCreate}>
      <div className={styles.stageGlow} />
      <div className={styles.dancer}>
        <div className={styles.head}>
          <div className={styles.ponytail} />
          <div className={styles.cap} />
          <div className={styles.face}>
            <div className={styles.sunglasses} />
          </div>
        </div>
        <div className={styles.torso}>
          <div className={styles.cropTop} />
          <div className={styles.midriff} />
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
      <div className={styles.title}>{i18n.text("workbench.empty.title")}</div>
      <div className={styles.hint}>{i18n.text("workbench.empty.hint")}</div>
    </div>
  );
};

export default EmptyHint;
