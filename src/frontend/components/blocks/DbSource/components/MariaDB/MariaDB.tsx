import React from "react";
import { BaseSql } from "../common";

interface MariaDBProps {
  item: Block.Item;
}

const MariaDB = (props: MariaDBProps) => {
  const { item } = props;
  return <BaseSql item={item} />;
};

export default MariaDB;
