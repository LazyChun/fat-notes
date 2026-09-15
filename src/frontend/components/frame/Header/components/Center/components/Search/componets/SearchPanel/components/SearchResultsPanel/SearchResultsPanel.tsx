import React from "react";
import styles from "./SearchResultsPanel.less";
import { Empty, Spin } from "antd";
import { useI18n } from "hooks";
import SearchItem from "../SearchItem/SearchItem";
import { GlobalSearchItem } from "../SearchTypes";

interface SearchResultsPanelProps {
  query: string;
  searching: boolean;
  items: GlobalSearchItem[];
  activeIndex: number;
  onActiveIndexChange: (index: number) => void;
  onSelect: (item: GlobalSearchItem) => void;
}

const SearchResultsPanel: React.FC<SearchResultsPanelProps> = (props) => {
  const {
    query,
    searching,
    items,
    activeIndex,
    onActiveIndexChange,
    onSelect,
  } = props;
  const i18n = useI18n();

  if (searching) {
    return (
      <div className={styles.loading}>
        <Spin size="small" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className={styles.empty}>
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={i18n.text("common.search.empty")}
        />
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {items.map((item, index) => (
        <SearchItem
          key={`${item.type}:${item.id}`}
          item={item}
          query={query}
          active={index === activeIndex}
          onMouseEnter={() => onActiveIndexChange(index)}
          onClick={() => onSelect(item)}
        />
      ))}
    </div>
  );
};

export default SearchResultsPanel;
