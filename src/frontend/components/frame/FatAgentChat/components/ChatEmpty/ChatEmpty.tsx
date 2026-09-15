import React from "react";
import { useI18n } from "hooks";
import styles from "./ChatEmpty.less";

const ChatEmpty = () => {
  const i18n = useI18n();
  return (
    <div className={styles.container}>
      <div className={styles.iconWrapper}>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="56"
          height="56"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={styles.icon}
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          <path d="M8 10h8" />
          <path d="M8 14h4" />
        </svg>
        <div className={styles.sparkle}>✦</div>
      </div>
      <h3 className={styles.title}>{i18n.text("chat.empty.title")}</h3>
      <p className={styles.desc}>{i18n.text("chat.empty.desc")}</p>
    </div>
  );
};

export default ChatEmpty;
