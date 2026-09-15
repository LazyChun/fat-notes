import React from "react";
import styles from "./FilterAction.less";

interface FilterActionProps {
  action: Block.Action;
}

const FilterAction = (props: FilterActionProps) => {
  return <div className={styles.container}></div>;
};

export default FilterAction;
