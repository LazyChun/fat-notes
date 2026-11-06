import React, { useEffect, useMemo } from "react";
import styles from "./MyFuncs.less";
import classnames from "classnames";
import { Spin } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onLoadMyFuncs } from "reducers/extension/extensionSlice";
import { FixedSizeList as List } from "react-window";
import AutoSizer from "react-virtualized-auto-sizer";
import { MyFuncCard, MyFuncsHeader } from "./components";
import { matchAnyPinyin } from "@/utils/pinyinMatch";

const CARD_HEIGHT = 272;
const MIN_CARD_WIDTH = 300;
const GAP = 16;

const MyFuncs: React.FC = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { myFuncsList, myFuncsLoading, myFuncsFilterValue } = useAppSelector(
    (state) => state.extension,
  );

  useEffect(() => {
    dispatch(onLoadMyFuncs());
  }, [dispatch]);

  const filteredList = useMemo(() => {
    const { searchText, tags } = myFuncsFilterValue;
    let list = myFuncsList;

    // 标签过滤
    if (tags && tags.length > 0) {
      list = list.filter((item) => {
        return tags.some((t) => item.tags?.includes(t));
      });
    }

    // 文本搜索过滤 (标题或描述)
    if (searchText) {
      list = list.filter((item) =>
        matchAnyPinyin([item.funcName, item.description], searchText),
      );
    }

    return list;
  }, [myFuncsList, myFuncsFilterValue]);

  const renderRow = ({
    index,
    style,
    data,
  }: {
    index: number;
    style: React.CSSProperties;
    data: { items: ExtensionState.MyFuncItem[]; columns: number };
  }) => {
    const { items, columns } = data;
    const startIndex = index * columns;
    const rowItems = items.slice(startIndex, startIndex + columns);

    return (
      <div
        style={{
          ...style,
          padding: `0 ${GAP}px`,
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", gap: GAP, height: CARD_HEIGHT }}>
          {rowItems.map((item) => (
            <MyFuncCard
              key={item.funcId}
              item={item}
              style={{
                width: `calc(${100 / columns}% - ${((columns - 1) * GAP) / columns}px)`,
              }}
            />
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className={classnames(styles.container)}>
      <MyFuncsHeader />

      <div className={styles.content}>
        <Spin spinning={myFuncsLoading} classNames={{ root: styles.spinWrapper }}>
          {filteredList.length === 0 && !myFuncsLoading ? (
            <div className={styles.empty}>{i18n.text("common.data.empty")}</div>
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

export default MyFuncs;
