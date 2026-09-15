import React, { CSSProperties, Key } from "react";
import styles from "./OptionItem.less";
import classNames from "classnames";
import { Checkbox } from "antd";
import { If, Else, Then } from "react-if";
import { get, head, isBoolean } from "lodash";
import { HighLightText, EllipsisText } from "components";

interface OptionItemProps {
  // 查询文本
  searchText?: string;
  // 展示值的key
  displayCols: Db.DbColumn[];
  selectedValues: Key[];
  itemKey: string;
  onSelect: (key: Key) => void;
  single: boolean;
  item: Db.DbRow;
  // 样式
  style?: CSSProperties;
  isLastOne?: boolean;
}

const OptionItem = (props: OptionItemProps) => {
  const {
    onSelect,
    single,
    itemKey,
    selectedValues,
    displayCols,
    searchText,
    item,
    style,
    isLastOne,
  } = props;
  const value = isBoolean(item[itemKey]) ? "" : item[itemKey];
  const isSelected = selectedValues
    .map((v) => String(v))
    .includes(String(value));
  const displayValue = get(item, head(displayCols)?.name) || "--";

  return (
    <div
      onClick={() => (single ? onSelect(String(value)) : null)}
      className={classNames(styles.container, {
        [styles.selected]: isSelected,
        [styles.lastOne]: isLastOne,
      })}
      style={style}
    >
      <If condition={single}>
        <Then>
          <EllipsisText title={displayValue}>
            <HighLightText searchText={searchText}>
              {String(displayValue)}
            </HighLightText>
          </EllipsisText>
        </Then>
        <Else>
          <Checkbox
            onChange={() => onSelect(String(value))}
            checked={isSelected}
          >
            <EllipsisText title={displayValue}>
              <HighLightText searchText={searchText}>
                {String(displayValue)}
              </HighLightText>
            </EllipsisText>
          </Checkbox>
        </Else>
      </If>
    </div>
  );
};

export default OptionItem;
