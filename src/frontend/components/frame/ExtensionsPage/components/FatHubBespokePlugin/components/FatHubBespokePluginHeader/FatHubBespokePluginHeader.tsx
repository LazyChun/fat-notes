import React from "react";
import styles from "./FatHubBespokePluginHeader.less";
import classnames from "classnames";
import { Input, Select } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import CatalogRefreshButton from "../../../CatalogRefreshButton/CatalogRefreshButton";

interface FatHubBespokePluginHeaderProps {
  searchText: string;
  onSearchTextChange: (value: string) => void;
  selectedCategory: string;
  onCategoryChange: (value: string) => void;
  selectedStatus: string;
  onStatusChange: (value: string) => void;
  categories: string[];
  statuses: string[];
  onRefreshCatalog: () => void | Promise<void>;
}

const FatHubBespokePluginHeader: React.FC<FatHubBespokePluginHeaderProps> = ({
  searchText,
  onSearchTextChange,
  selectedCategory,
  onCategoryChange,
  selectedStatus,
  onStatusChange,
  categories,
  statuses,
  onRefreshCatalog,
}) => {
  const i18n = useI18n();

  return (
    <div className={classnames(styles.header)}>
      <Input
        size="small"
        className={styles.searchInput}
        prefix={<SearchOutlined />}
        allowClear
        value={searchText}
        placeholder={i18n.text(
          "extensions.fatHub.bespokePlugins.search.placeholder",
        )}
        onChange={(e) => onSearchTextChange(e.target.value)}
      />
      <Select
        className={styles.filterSelect}
        size="small"
        value={selectedCategory || "__all__"}
        onChange={(value) =>
          onCategoryChange(value === "__all__" ? "" : String(value))
        }
        options={[
          {
            label: i18n.text(
              "extensions.fatHub.bespokePlugins.filter.category.all",
            ),
            value: "__all__",
          },
          ...categories.map((it) => ({ label: it, value: it })),
        ]}
      />
      <Select
        className={styles.filterSelect}
        size="small"
        value={selectedStatus || "__all__"}
        onChange={(value) =>
          onStatusChange(value === "__all__" ? "" : String(value))
        }
        options={[
          {
            label: i18n.text(
              "extensions.fatHub.bespokePlugins.filter.status.all",
            ),
            value: "__all__",
          },
          ...statuses.map((it) => ({ label: it, value: it })),
        ]}
      />
      <CatalogRefreshButton onRefreshed={onRefreshCatalog} />
    </div>
  );
};

export default FatHubBespokePluginHeader;
