import React from "react";
import styles from "./RangeItem.less";
import classNames from "classnames";
import { HighLightText } from "components";

interface RangeItemProps {
  value: string;
  item: { text: string; rTime: string };
  onSelect: () => void;
  searchText: string;
}

const RangeItem = (props: RangeItemProps) => {
  const { value, item, onSelect, searchText } = props;
  const selected = item.rTime === value;
  return (
    <div
      className={classNames(styles.container, { [styles.selected]: selected })}
      onClick={() => onSelect()}
    >
      <HighLightText searchText={searchText}>{item.text}</HighLightText>
    </div>
  );
};

export default RangeItem;
