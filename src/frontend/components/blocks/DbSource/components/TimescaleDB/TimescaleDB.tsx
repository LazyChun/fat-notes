import React from "react";
import { BaseSql } from "../common";

interface TimescaleDBProps {
  item: Block.Item;
}

const TimescaleDB = (props: TimescaleDBProps) => {
  const { item } = props;
  return <BaseSql item={item} />;
};

export default TimescaleDB;
