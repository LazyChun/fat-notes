import React from "react";
import styles from "./FatChatPage.less";
import { FatAgentChat } from "components";

const FatChatPage = () => {
  return (
    <div className={styles.container}>
      <FatAgentChat />
    </div>
  );
};

export default FatChatPage;
