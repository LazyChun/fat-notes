/*
 * Bespoke plugin management page — displays the user's bespoke plugins in a
 * card grid (search + new button header), supports build / toggle / delete.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import styles from "./CustomBespokePlugin.less";
import classnames from "classnames";
import { Empty, Spin } from "antd";
import { FixedSizeList as List } from "react-window";
import AutoSizer from "react-virtualized-auto-sizer";
import requests from "@/utils/requests";
import {
  BespokePluginCard,
  CreatePluginModal,
  CustomBespokePluginHeader,
} from "./components";
import type { BespokePluginItem } from "./components/BespokePluginCard/BespokePluginCard";

const CARD_HEIGHT = 320;
const MIN_CARD_WIDTH = 340;
const GAP = 16;

interface RowData {
  items: BespokePluginItem[];
  columns: number;
  onChanged: () => void | Promise<void>;
}

const CustomBespokePlugin: React.FC = () => {
  const [items, setItems] = useState<BespokePluginItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [searchText, setSearchText] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await requests.get<BespokePluginItem[]>(
        "app/bespokePlugin/listBespokePlugins",
      );
      if (resp.isOk && Array.isArray(resp.data)) {
        setItems(resp.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const filteredList = useMemo(() => {
    const kw = searchText.trim().toLowerCase();
    if (!kw) return items;
    return items.filter((it) => {
      const name = String(it.name || "").toLowerCase();
      const id = String(it.id || "").toLowerCase();
      const desc = String(it.description || "").toLowerCase();
      return name.includes(kw) || id.includes(kw) || desc.includes(kw);
    });
  }, [items, searchText]);

  const handleCreateSuccess = useCallback(() => {
    setCreateOpen(false);
    void reload();
  }, [reload]);

  const renderRow = ({
    index,
    style,
    data,
  }: {
    index: number;
    style: React.CSSProperties;
    data: RowData;
  }) => {
    const { items: rowSource, columns, onChanged } = data;
    const startIndex = index * columns;
    const rowItems = rowSource.slice(startIndex, startIndex + columns);

    return (
      <div
        style={{
          ...style,
          display: "flex",
          gap: GAP,
          padding: `0 ${GAP}px ${GAP}px ${GAP}px`,
          boxSizing: "border-box",
        }}
      >
        {rowItems.map((item) => (
          <BespokePluginCard
            key={`${item.id}:${item.isBuilt ? 1 : 0}:${item.version || ""}:${item.lastBuildTime || ""}`}
            item={item}
            onChanged={onChanged}
            style={{
              width: `calc(${100 / columns}% - ${
                ((columns - 1) * GAP) / columns
              }px)`,
              height: CARD_HEIGHT,
            }}
          />
        ))}
      </div>
    );
  };

  return (
    <div className={classnames(styles.container)}>
      <CustomBespokePluginHeader
        searchText={searchText}
        onSearchTextChange={setSearchText}
        onCreate={() => setCreateOpen(true)}
      />

      <div className={styles.content}>
        <Spin spinning={loading} classNames={{ root: styles.spinWrapper }}>
          {filteredList.length === 0 && !loading ? (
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
                    itemData={{
                      items: filteredList,
                      columns,
                      onChanged: reload,
                    }}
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

      <CreatePluginModal
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onSuccess={handleCreateSuccess}
      />
    </div>
  );
};

export default CustomBespokePlugin;
