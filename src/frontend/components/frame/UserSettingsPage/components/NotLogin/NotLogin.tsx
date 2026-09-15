import React from "react";
import { Result } from "antd";
import { useI18n } from "hooks";
import styles from "./NotLogin.less";

const NotLogin = () => {
  const i18n = useI18n();
  return (
    <div className={styles.container}>
      <Result
        icon={
          <div className={styles.characterWrapper}>
            <div className={styles.halo}></div>
            <div className={styles.character}>
              <div className={styles.head}>
                <div className={styles.eye + " " + styles.eyeLeft}></div>
                <div className={styles.eye + " " + styles.eyeRight}></div>
                <div className={styles.mouth}></div>
                <div className={styles.antenna}>
                  <div className={styles.antennaDot}></div>
                </div>
              </div>
              <div className={styles.body}>
                <div className={styles.belly}></div>
              </div>
              <div className={styles.arm + " " + styles.armWave}>
                <div className={styles.hand}></div>
              </div>
              <div className={styles.arm + " " + styles.armRest}>
                <div className={styles.hand}></div>
              </div>
            </div>
            <div className={styles.shadow}></div>
          </div>
        }
        title={i18n.text("user.settings.notLoggedIn")}
        subTitle={
          <span className={styles.subTitle}>
            {i18n.text("user.settings.pleaseLogin")}
          </span>
        }
      />
    </div>
  );
};

export default NotLogin;
