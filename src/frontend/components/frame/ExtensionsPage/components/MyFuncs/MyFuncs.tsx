import React, { useEffect, useMemo, useRef, useState } from "react";
import styles from "./MyFuncs.less";
import classnames from "classnames";
import { Empty, Spin } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onLoadMyFuncs } from "reducers/extension/extensionSlice";
import { FixedSizeList as List } from "react-window";
import AutoSizer from "react-virtualized-auto-sizer";
import { MyFuncCard, MyFuncsHeader } from "./components";

const CARD_HEIGHT = 180;
const MIN_CARD_WIDTH = 300;
const GAP = 16;

const MyFuncs: React.FC = () => {
  const dispatch = useAppDispatch();
  const { myFuncsList, myFuncsLoading, myFuncsFilterValue } = useAppSelector(
    (state) => state.extension,
  );
  const isLoggedIn = useAppSelector((state) => state.auth.isLoggedIn);
  const [remoteLatestVersions, setRemoteLatestVersions] = useState<
    Record<string, ExtensionState.FuncVersionResponse>
  >({});
  const fetchKeyRef = useRef("");
  const fetchSeqRef = useRef(0);

  useEffect(() => {
    dispatch(onLoadMyFuncs());
  }, [dispatch]);

  useEffect(() => {
    if (!isLoggedIn) {
      setRemoteLatestVersions({});
      fetchKeyRef.current = "";
      return;
    }
    if (myFuncsLoading) return;

    const fetchKey = String((myFuncsList || []).length);
    if (fetchKey === "0") {
      setRemoteLatestVersions({});
      fetchKeyRef.current = "";
      return;
    }
    if (fetchKey === fetchKeyRef.current) return;
    fetchKeyRef.current = fetchKey;

    const seq = (fetchSeqRef.current += 1);
    (async () => {
      const resp = await $.get<
        | ExtensionState.FuncVersionResponse[]
        | { items?: ExtensionState.FuncVersionResponse[] }
      >("auth/funcs/my-latest-versions");
      if (seq !== fetchSeqRef.current) return;
      if (!resp.isOk) {
        setRemoteLatestVersions({});
        return;
      }

      const raw = resp.data;
      const items = Array.isArray(raw) ? raw : raw?.items;
      if (!Array.isArray(items)) {
        setRemoteLatestVersions({});
        return;
      }

      const map: Record<string, ExtensionState.FuncVersionResponse> = {};
      for (const item of items) {
        const funcId = String(item.func_id || item.funcId || "").trim();
        if (!funcId) continue;
        map[funcId] = item;
      }
      setRemoteLatestVersions(map);
    })();
  }, [isLoggedIn, myFuncsLoading, myFuncsList]);

  const listWithRemote = useMemo(() => {
    return (myFuncsList || []).map((item) => ({
      ...item,
      remoteLatestVersion:
        remoteLatestVersions[String(item.funcId || "").trim()],
    }));
  }, [myFuncsList, remoteLatestVersions]);

  const filteredList = useMemo(() => {
    const { searchText, tags } = myFuncsFilterValue;
    let list = listWithRemote;

    // 标签过滤
    if (tags && tags.length > 0) {
      list = list.filter((item) => {
        return tags.some((t) => item.tags?.includes(t));
      });
    }

    // 文本搜索过滤 (标题或描述)
    if (searchText) {
      const lowerSearch = searchText.toLowerCase();
      list = list.filter((item) => {
        const nameMatch = item.funcName?.toLowerCase().includes(lowerSearch);
        const descMatch = item.description?.toLowerCase().includes(lowerSearch);
        return nameMatch || descMatch;
      });
    }

    return list;
  }, [listWithRemote, myFuncsFilterValue]);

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
        style={{ ...style, display: "flex", gap: GAP, padding: `0 ${GAP}px` }}
      >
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
    );
  };

  return (
    <div className={classnames(styles.container)}>
      <MyFuncsHeader />

      <div className={styles.content}>
        <Spin spinning={myFuncsLoading} classNames={{ root: styles.spinWrapper }}>
          {filteredList.length === 0 && !myFuncsLoading ? (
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

export default MyFuncs;
