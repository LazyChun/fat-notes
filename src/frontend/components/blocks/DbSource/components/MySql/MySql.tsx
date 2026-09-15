import React from "react";
import classNames from "classnames";
import styles from "./MySql.less";
import { BaseSql } from "../common";

interface MySqlProps {
  item: Block.Item;
}

const MySql = (props: MySqlProps) => {
  const { item } = props;
  return <BaseSql item={item} />;
};

export default MySql;
