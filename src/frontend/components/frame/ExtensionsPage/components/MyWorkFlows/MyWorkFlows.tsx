import React, { useEffect, useMemo } from "react";
import styles from "./MyWorkFlows.less";
import classnames from "classnames";
import { Empty, Spin } from "antd";
import { FixedSizeList as List } from "react-window";
import AutoSizer from "react-virtualized-auto-sizer";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onLoadMyWorkFlows } from "reducers/extension/extensionSlice";
import { MyWorkFlowCard, MyWorkFlowsHeader } from "./components";

const CARD_HEIGHT = 272;
const MIN_CARD_WIDTH = 300;
const GAP = 16;

const MyWorkFlows: React.FC = () => {
  const dispatch = useAppDispatch();
  const { myWorkFlowsList, myWorkFlowsLoading, myWorkFlowsFilterValue } =
    useAppSelector((state) => state.extension);

  useEffect(() => {
    dispatch(onLoadMyWorkFlows());
  }, [dispatch]);

  const filteredList = useMemo(() => {
    const { searchText, tags } = myWorkFlowsFilterValue;
    let list = myWorkFlowsList;

    if (tags && tags.length > 0) {
      list = list.filter((item) => {
        return tags.some((t) => item.tags?.includes(t));
      });
    }

    if (searchText) {
      const lowerSearch = searchText.toLowerCase();
      list = list.filter((item) => {
        const nameMatch = item.name?.toLowerCase().includes(lowerSearch);
        const descMatch = item.description?.toLowerCase().includes(lowerSearch);
        return nameMatch || descMatch;
      });
    }

    return list;
  }, [myWorkFlowsList, myWorkFlowsFilterValue]);

  const renderRow = ({
    index,
    style,
    data,
  }: {
    index: number;
    style: React.CSSProperties;
    data: { items: ExtensionState.MyWorkFlowItem[]; columns: number };
  }) => {
    const { items, columns } = data;
    const startIndex = index * columns;
    const rowItems = items.slice(startIndex, startIndex + columns);

    return (
      <div
        style={{ ...style, display: "flex", gap: GAP, padding: `0 ${GAP}px` }}
      >
        {rowItems.map((item) => (
          <MyWorkFlowCard
            key={item.id}
            item={item}
            style={{
              width: `calc(${100 / columns}% - ${((columns - 1) * GAP) / columns}px)`,
            }}
          />
        ))}
      </div>
    );
  };

  return (
    <div className={classnames(styles.container)}>
      <MyWorkFlowsHeader />
      <div className={styles.content}>
        <Spin
          spinning={myWorkFlowsLoading}
          classNames={{ root: styles.spinWrapper }}
        >
          {filteredList.length === 0 && !myWorkFlowsLoading ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />
          ) : (
            <AutoSizer disableHeight={false} disableWidth={false}>
              {({ height, width }) => {
                const columns = Math.max(
                  1,
                  Math.floor((width - GAP) / (MIN_CARD_WIDTH + GAP)),
                );
                const rowCount = Math.ceil(filteredList.length / columns);

                return (
                  <List
                    height={height}
                    width={width}
                    itemCount={rowCount}
                    itemSize={CARD_HEIGHT + GAP}
                    itemData={{ items: filteredList, columns }}
                    overscanCount={2}
                  >
                    {renderRow}
                  </List>
                );
              }}
            </AutoSizer>
          )}
        </Spin>
      </div>
    </div>
  );
};

export default MyWorkFlows;
