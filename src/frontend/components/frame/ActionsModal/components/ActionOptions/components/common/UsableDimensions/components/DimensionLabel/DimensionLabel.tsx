import React from "react";
import styles from "./DimensionLabel.less";

interface DimensionLabelProps {
  text: string;
}

const DimensionLabel = (props: DimensionLabelProps) => {
  const { text } = props;
  return <div className={styles.container}>{text}</div>;
};

export default DimensionLabel;
