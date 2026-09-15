import React from "react";
import styles from "./Center.less";
import classnames from "classnames";
import { Search, AiChartBtn } from "./components";
import { Space } from "antd";

interface CenterProps {}

const Center = () => {
  return (
    <div className={classnames(styles.container)}>
      <Search />
      <AiChartBtn />
    </div>
  );
};

export default Center;
