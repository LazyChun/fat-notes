import React from "react";
import { Tag } from "antd";
import { useI18n } from "hooks";

export interface CatalogTagItem {
  id?: string;
  name?: string;
}

interface CatalogBadgesProps {
  tags?: Array<CatalogTagItem | string>;
  securityLevel?: string;
}

const SECURITY_KEY: Record<string, string> = {
  safe: "extensions.catalog.security.safe",
  fairly_safe: "extensions.catalog.security.fairlySafe",
  normal: "extensions.catalog.security.normal",
  mild_risk: "extensions.catalog.security.mildRisk",
  dangerous: "extensions.catalog.security.dangerous",
};

const SECURITY_COLOR: Record<string, string> = {
  safe: "green",
  fairly_safe: "cyan",
  normal: "blue",
  mild_risk: "orange",
  dangerous: "red",
};

const normalizeTags = (tags?: Array<CatalogTagItem | string>): CatalogTagItem[] => {
  const items: CatalogTagItem[] = [];
  const seen = new Set<string>();
  for (const tag of tags || []) {
    const name = typeof tag === "string" ? tag.trim() : String(tag?.name || "").trim();
    const id = typeof tag === "string" ? name : String(tag?.id || name).trim();
    if (!name || seen.has(id)) {
      continue;
    }
    seen.add(id);
    items.push({ id, name });
  }
  return items;
};

const CatalogBadges: React.FC<CatalogBadgesProps> = ({ tags, securityLevel }) => {
  const i18n = useI18n();
  const level = SECURITY_KEY[String(securityLevel || "").trim()] ? String(securityLevel).trim() : "normal";
  const items = normalizeTags(tags);
  return (
    <>
      <Tag color={SECURITY_COLOR[level]}>{i18n.text(SECURITY_KEY[level])}</Tag>
      {items.map((tag) => (
        <Tag key={tag.id} color={tag.id === "official" ? "gold" : "default"}>
          {tag.name}
        </Tag>
      ))}
    </>
  );
};

export default CatalogBadges;
