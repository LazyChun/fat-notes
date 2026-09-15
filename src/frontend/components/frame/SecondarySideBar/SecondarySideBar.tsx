import React from "react";
import styles from "./SecondarySideBar.less";
import clasnames from "classnames";
import { FatAgentChat } from "components";

//次边栏 AI 侧栏
const SecondarySideBar = () => {
  return (
    <div className={clasnames(styles.container)}>
      <FatAgentChat />
    </div>
  );
};

export default SecondarySideBar;
