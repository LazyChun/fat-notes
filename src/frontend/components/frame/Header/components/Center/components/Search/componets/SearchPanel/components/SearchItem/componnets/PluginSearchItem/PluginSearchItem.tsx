import React from "react";
import { AppstoreOutlined } from "@ant-design/icons";
import { HighLightText } from "components";
import { resolvePluginSearchItem } from "@/pluginSdk/registry";
import styles from "../../SearchItem.less";
import { PluginGlobalSearchItem } from "../../../SearchTypes";

interface PluginSearchItemProps {
  item: PluginGlobalSearchItem;
  query: string;
}

const PluginSearchItem: React.FC<PluginSearchItemProps> = (props) => {
  const { item, query } = props;
  const match = item.match || { field: "name", ranges: [], score: 0 };
  const descSearchText = match.field !== "name" ? query : "";

  // icon 回退：实时搜索项自带组件 → 注册表解析（recent 重放场景）→ 提供者默认 → 通用图标
  let IconComp = item.pluginIcon;
  if (!IconComp) {
    const payload = item.action?.payload || {};
    const resolved = resolvePluginSearchItem(
      String(payload.pluginId || ""),
      String(payload.providerId || ""),
      String(payload.itemId || ""),
    );
    IconComp = resolved?.item.icon || resolved?.provider.icon;
  }
  const RenderedIcon = IconComp || AppstoreOutlined;

  return (
    <span className={styles.left}>
      <span className={styles.icon}>
        <RenderedIcon />
      </span>
      <span className={styles.texts}>
        <span className={styles.title}>
          <HighLightText searchText={query}>{item.name}</HighLightText>
        </span>
        <span className={styles.desc}>
          <HighLightText searchText={descSearchText}>
            {item.desc || ""}
          </HighLightText>
        </span>
      </span>
    </span>
  );
};

export default PluginSearchItem;
