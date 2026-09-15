import React, { useContext } from "react";
import classNames from "classnames";
import styles from "./QueryName.less";
import { QueryContext } from "../../../query";

interface QueryNameProps {}

const QueryName = (props: QueryNameProps) => {
  const { query } = useContext(QueryContext);
  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.label)}>{query.refId}</div>
    </div>
  );
};

export default QueryName;
