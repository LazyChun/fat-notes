import React, { useCallback, useEffect, useMemo, useRef } from "react";
import styles from "./FuncsList.less";
import classNames from "classnames";
import {
  FixedSizeList as List,
  type ListChildComponentProps,
} from "react-window";
import AutoSizer from "react-virtualized-auto-sizer";
import { Empty, Spin, Tag, Tooltip } from "antd";
import { HighLightText } from "components";
import { useI18n } from "hooks";
import { isEmpty, trim } from "lodash";
import { useAppSelector, useAppDispatch } from "reducers/store";
import {
  SystemTagItem,
  fetchSystemDataConf,
} from "reducers/settings/systemDataSlice";
import { onOpenFuncInActiveTab, onSelectFunc } from "reducers/func/funcSlice";

export interface FuncIndexItem {
  funcId: string;
  funcName?: string;
  description?: string;
  tags?: string[];
  boardId?: string;
  bookId?: string;
  panelW?: number;
  panelH?: number;
  createTime?: string;
  lastUpdatedTime?: string;
}

interface FuncsListProps {
  loading?: boolean;
  items: FuncIndexItem[];
  searchText?: string;
}

type RowData = {
  items: FuncIndexItem[];
  searchText: string;
  systemTags: SystemTagItem[];
  activeFuncId: string;
  onOpenInActiveTab: (item: FuncIndexItem) => void;
  onOpenInNewTab: (item: FuncIndexItem) => void;
};

const Row = (props: ListChildComponentProps<RowData>) => {
  const { index, style, data } = props;
  const item = data.items[index];
  const searchText = data.searchText;
  const systemTags = data.systemTags || [];
  const activeFuncId = data.activeFuncId;
  const onOpenInActiveTab = data.onOpenInActiveTab;
  const onOpenInNewTab = data.onOpenInNewTab;
  const clickTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const tags = Array.isArray(item.tags) ? item.tags : [];

  const mappedTags = tags.map((tagId) => {
    const found = systemTags.find((st) => st.id === tagId);
    return found
      ? { id: found.id, name: found.name, color: found.color }
      : { id: tagId, name: tagId, color: undefined };
  });

  const visibleTags = mappedTags.slice(0, 2);
  const hiddenTags = mappedTags.slice(2);
  const restCount = hiddenTags.length;
  const iconSrc = `/app/func/getFuncIcon?funcId=${encodeURIComponent(item.funcId)}`;
  const desc = String(item.description || "").trim();

  useEffect(() => {
    return () => {
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current);
      }
    };
  }, []);

  return (
    <div style={style} className={styles.rowWrap}>
      <div
        className={classNames(styles.row, {
          [styles.rowActive]: item.funcId === activeFuncId,
        })}
        onClick={() => {
          if (clickTimerRef.current) {
            clearTimeout(clickTimerRef.current);
          }
          clickTimerRef.current = setTimeout(() => {
            onOpenInActiveTab(item);
          }, 300);
        }}
        onDoubleClick={() => {
          if (clickTimerRef.current) {
            clearTimeout(clickTimerRef.current);
          }
          onOpenInNewTab(item);
        }}
      >
        <img
          className={styles.icon}
          src={iconSrc}
          alt={item.funcName || item.funcId}
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
        <div className={styles.content}>
          <div className={styles.topLine} title={item.funcName || item.funcId}>
            <div className={styles.name}>
              <HighLightText searchText={searchText}>
                {item.funcName || item.funcId}
              </HighLightText>
            </div>
            {!isEmpty(visibleTags) && (
              <div className={styles.tags}>
                {visibleTags.map((t) => (
                  <Tag
                    key={t.id}
                    color={t.color || undefined}
                    className={styles.tag}
                  >
                    {t.name}
                  </Tag>
                ))}
                {restCount > 0 && (
                  <Tooltip
                    title={
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "4px",
                        }}
                      >
                        {hiddenTags.map((t) => (
                          <Tag
                            key={t.id}
                            color={t.color || undefined}
                            style={{ margin: 0 }}
                          >
                            {t.name}
                          </Tag>
                        ))}
                      </div>
                    }
                  >
                    <Tag className={styles.tag}>+{restCount}</Tag>
                  </Tooltip>
                )}
              </div>
            )}
          </div>
          {desc && (
            <div className={styles.desc} title={desc}>
              <HighLightText searchText={searchText}>{desc}</HighLightText>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const FuncsList = (props: FuncsListProps) => {
  const { loading, items, searchText } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const systemTags = useAppSelector((state) => state.systemData.tags);
  const didLoadSystemData = useAppSelector((state) => state.systemData.didLoad);
  const activeFuncId = useAppSelector((state) => state.func.activeFuncId);

  useEffect(() => {
    if (!didLoadSystemData) {
      dispatch(fetchSystemDataConf());
    }
  }, [didLoadSystemData, dispatch]);

  const q = useMemo(() => trim(searchText || ""), [searchText]);
  const handleOpenInActiveTab = useCallback(
    (item: FuncIndexItem) => {
      dispatch(onOpenFuncInActiveTab(item));
    },
    [dispatch],
  );
  const handleOpenInNewTab = useCallback(
    (item: FuncIndexItem) => {
      dispatch(onSelectFunc(item));
    },
    [dispatch],
  );

  const data = useMemo<RowData>(() => {
    return {
      items,
      searchText: q,
      systemTags,
      activeFuncId,
      onOpenInActiveTab: handleOpenInActiveTab,
      onOpenInNewTab: handleOpenInNewTab,
    };
  }, [
    activeFuncId,
    handleOpenInActiveTab,
    handleOpenInNewTab,
    items,
    q,
    systemTags,
  ]);

  if (loading && isEmpty(items)) {
    return (
      <div className={classNames(styles.loading)}>
        <Spin />
      </div>
    );
  }

  if (isEmpty(items)) {
    return (
      <div className={classNames(styles.empty)}>
        <Empty
          description={
            q
              ? i18n.text("common.search.empty")
              : i18n.text("common.data.empty.now")
          }
        />
      </div>
    );
  }

  return (
    <div className={classNames(styles.container)}>
      <AutoSizer disableWidth={false} disableHeight={false}>
        {({ width, height }) => {
          return (
            <List
              width={width}
              height={height}
              itemCount={items.length}
              itemSize={64} // 增加 itemSize 给间隔留出空间
              itemData={data}
            >
              {Row}
            </List>
          );
        }}
      </AutoSizer>
      {loading && (
        <div className={styles.loadingMask}>
          <Spin />
        </div>
      )}
    </div>
  );
};

export default FuncsList;
