import React from "react";
import styles from "./PicDisplay.less";
import classNames from "classnames";
import { RelateLabelDisplay } from "../Common";

const PicDisplay = () => {
  return (
    <div className={classNames(styles.container)}>
      <RelateLabelDisplay />
    </div>
  );
};

export default PicDisplay;
