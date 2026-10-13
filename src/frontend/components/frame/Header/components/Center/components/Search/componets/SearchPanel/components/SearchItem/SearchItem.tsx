import React from "react";
import styles from "./SearchItem.less";
import classNames from "classnames";
import { GlobalSearchItem, PluginGlobalSearchItem } from "../SearchTypes";
import { useI18n } from "hooks";
import {
  AppSearchItem,
  FileSearchItem,
  FuncSearchItem,
  McpServerSearchItem,
  McpToolSearchItem,
  PluginSearchItem,
  SkillSearchItem,
  WorkFlowSearchItem,
} from "./componnets";

interface SearchItemProps {
  item: GlobalSearchItem;
  query: string;
  active: boolean;
  onMouseEnter?: () => void;
  onClick: () => void;
}

const SearchItem: React.FC<SearchItemProps> = (props) => {
  const { item, query, active, onMouseEnter, onClick } = props;
  const i18n = useI18n();

  const renderItemContent = () => {
    switch (item.type) {
      case "file":
        return <FileSearchItem item={item} query={query} />;
      case "extension":
      case "feature":
        return <AppSearchItem item={item} query={query} />;
      case "workflow":
        return <WorkFlowSearchItem item={item} query={query} />;
      case "skill":
        return <SkillSearchItem item={item} query={query} />;
      case "mcp_tool":
        return <McpToolSearchItem item={item} query={query} />;
      case "mcp_server":
        return <McpServerSearchItem item={item} query={query} />;
      case "plugin":
        return (
          <PluginSearchItem
            item={item as PluginGlobalSearchItem}
            query={query}
          />
        );
      case "bespoke_plugin":
      case "collection":
        return <AppSearchItem item={item} query={query} />;
      default:
        return <FuncSearchItem item={item} query={query} />;
    }
  };

  return (
    <button
      type="button"
      className={classNames(styles.container, active ? styles.active : "")}
      onMouseEnter={onMouseEnter}
      onClick={onClick}
    >
      {renderItemContent()}
      <span className={styles.typeTag}>
        {(item.meta?.tag as string | undefined) ||
          i18n.text(`common.globalSearch.type.${item.type}`)}
      </span>
    </button>
  );
};

export default SearchItem;
