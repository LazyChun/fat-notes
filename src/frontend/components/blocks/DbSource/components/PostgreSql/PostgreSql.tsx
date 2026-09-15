import React from "react";
import { BaseSql } from "../common";

interface PostgreSqlProps {
  item: Block.Item;
}

const PostgreSql = (props: PostgreSqlProps) => {
  const { item } = props;
  return <BaseSql item={item} />;
};

export default PostgreSql;
