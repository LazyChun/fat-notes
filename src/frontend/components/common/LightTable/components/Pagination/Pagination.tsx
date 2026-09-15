import React from "react";
import styles from "./Pagination.less";
import classNames from "classnames";

interface PaginationProps {}

const Pagination = (props: PaginationProps) => {
  return <div className={classNames(styles.container)}></div>;
};

export default Pagination;
