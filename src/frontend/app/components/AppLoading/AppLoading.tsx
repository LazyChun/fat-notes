/*
 * @Author: zhangchun
 * @Date: 2026-09-16 00:30:08
 * @Last Modified by:   zhangchun
 * @Last Modified time: 2026-09-16 00:30:08
 */
import React, { useEffect, useState } from "react";
import styles from "./AppLoading.less";
import logo from "../../../components/icons/light/images/logo.svg";

/**
 * 后端未就绪时展示的全屏加载态
 */
const AppLoading: React.FC = () => {
  const [loadingText, setLoadingText] = useState("Initializing...");

  // 轮播加载文案，避免长时间等待时界面静止
  useEffect(() => {
    const texts = [
      "Initializing...",
      "Loading resources...",
      "Preparing workspace...",
    ];
    let i = 0;
    const interval = setInterval(() => {
      i = (i + 1) % texts.length;
      setLoadingText(texts[i]);
    }, 800);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <img src={logo} alt="FatNotes Logo" className={styles.logo} />
        <div className={styles.title}>FatNotes</div>
        <div className={styles.subtitle}>Empower Your Knowledge</div>

        <div className={styles.loader}></div>
        <div className={styles.status}>{loadingText}</div>
      </div>

      <div className={styles.footer}>
        © {new Date().getFullYear()} FatNotes Team. All Rights Reserved.
      </div>
    </div>
  );
};

export default AppLoading;
