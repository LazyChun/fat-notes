import React from "react";
import styles from "./RecentUsePanel.less";
import { useI18n } from "hooks";
import SearchItem from "../SearchItem/SearchItem";
import { GlobalSearchItem } from "../SearchTypes";

interface RecentUsePanelProps {
  query: string;
  items: GlobalSearchItem[];
  onSelect: (item: GlobalSearchItem) => void;
}

const RecentUsePanel: React.FC<RecentUsePanelProps> = (props) => {
  const { query, items, onSelect } = props;
  const i18n = useI18n();

  return (
    <div className={styles.container}>
      <div className={styles.title}>
        {i18n.text("common.globalSearch.recent")}
      </div>
      {items.length === 0 ? (
        <div className={styles.empty}>
          {i18n.text("common.globalSearch.recent.empty")}
        </div>
      ) : (
        <div className={styles.list}>
          {items.map((item) => (
            <SearchItem
              key={`${item.type}:${item.id}`}
              item={item}
              query={query}
              active={false}
              onMouseEnter={undefined}
              onClick={() => onSelect(item)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default RecentUsePanel;
