import React, { Key, useRef, UIEvent } from "react";
import styles from "./OptionsList.less";
import { FixedSizeList as List } from "react-window";
import AutoSizer from "react-virtualized-auto-sizer";
import classNames from "classnames";
import { OptionItem } from "./components";
import { debounce } from "lodash";
import { If, Else, Then } from "react-if";
import { Empty } from "antd";

interface OptionsListProps {
  // 加载状态
  loading?: boolean;
  // 查询文本
  searchText?: string;
  // 查找更多
  onFetchMore?: () => void;
  // 数据项目
  items: Db.DbRow[];
  itemKey: string;
  // 展示值的key
  displayCols: Db.DbColumn[];
  single?: boolean;
  selectedValues: Key[];
  onSelect?: (values: Key[]) => void;
}

const OptionsList = (props: OptionsListProps) => {
  const {
    loading,
    onFetchMore,
    items,
    searchText,
    itemKey,
    displayCols = [],
    single,
    selectedValues,
    onSelect,
  } = props;
  const listRef = useRef<HTMLDivElement>(null);
  const handleScroll = debounce((updated: boolean) => {
    if (updated) {
      onFetchMore();
    }
  }, 100);
  // 选择单项
  const handleSelect = (selectedKey: Key) => {
    if (single) {
      if (selectedValues.includes(selectedKey)) {
        onSelect([]);
      } else {
        onSelect([selectedKey]);
      }
    } else {
      if (selectedValues.includes(selectedKey)) {
        onSelect(selectedValues.filter((value) => value !== selectedKey));
      } else {
        onSelect(selectedValues.concat(selectedKey));
      }
    }
  };

  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.levelItems)}>
        <If condition={items.length}>
          <Then>
            <AutoSizer disableWidth={false} disableHeight={false}>
              {({ width, height }) => {
                const itemCount = (items?.length || 0) + 1;
                return (
                  <List
                    outerRef={listRef}
                    width={width}
                    height={height + 30}
                    itemCount={itemCount}
                    itemSize={24}
                    onScroll={({ scrollUpdateWasRequested }) =>
                      handleScroll(scrollUpdateWasRequested)
                    }
                  >
                    {({ index, style }) => {
                      const isLastOne = itemCount === index + 1;
                      if (isLastOne) {
                        return <div key={"lastOne"} style={style}></div>;
                      }
                      const item = items[index];
                      return (
                        <OptionItem
                          key={index}
                          single={single}
                          item={item}
                          style={style}
                          isLastOne={index === itemCount - 2}
                          onSelect={handleSelect}
                          itemKey={itemKey}
                          searchText={searchText}
                          selectedValues={selectedValues}
                          displayCols={displayCols}
                        />
                      );
                    }}
                  </List>
                );
              }}
            </AutoSizer>
          </Then>
          <Else>
            <div className={styles.empty}>
              <Empty />
            </div>
          </Else>
        </If>
      </div>
    </div>
  );
};

export default OptionsList;
