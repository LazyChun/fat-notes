import React from "react";
import classNames from "classnames";
import styles from "./FunOperations.less";
import { AddFuncOperation, FuncItems } from "./components";

interface FuncOperationsProps {}

const FuncOperations = (props: FuncOperationsProps) => {
  return (
    <div className={classNames(styles.container)}>
      <FuncItems />
      <AddFuncOperation />
    </div>
  );
};

export default FuncOperations;
