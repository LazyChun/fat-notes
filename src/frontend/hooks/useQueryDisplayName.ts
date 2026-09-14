/*
 * @Author: lazychun
 * @Date: 2026-09-15 03:01:37
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 03:01:37
 */
import { useI18n } from "hooks";
import { useAppSelector } from "reducers/store";
import { useMemo } from "react";

interface UseQueryDisplayNameProps {
  query: Block.Query;
}

const useQueryDisplayName = (props?: UseQueryDisplayNameProps) => {
  const { query } = props || {};
  const i18n = useI18n();
  const dsItems = useAppSelector((state) => state.ds.sources);
  const getQueryDisplayName = (query: Block.Query) => {
    if (!query) {
      return "--";
    }
    if (query.type === "expression") {
      if (query.expressionConfig.type === "math") {
        return query.expressionConfig.mathValue || "--";
      }
      return i18n.text("widget.query.expression");
    }
    const dsItem = dsItems.find((item) => item.id === query.dbSource);
    const dsTable = dsItem?.tables?.find(
      (t) => t.id === query.dataConfig?.dsTableId,
    );
    if (dsItem && dsTable) {
      return dsItem.name + "-" + dsTable.name;
    }
    return "--";
  };

  // 展示名称
  const displayName = useMemo(() => {
    return getQueryDisplayName(query);
  }, [i18n.locale, $.toKey(query, dsItems)]);

  const getDimensionNameById = (dimensionId: string) => {
    if (query.type !== "query") {
      return "--";
    }
    const dsItem = dsItems.find((item) => item.id === query.dbSource);
    const dsTable = dsItem?.tables?.find(
      (t) => t.id === query.dataConfig?.dsTableId,
    );
    const dsCols =
      dsTable.columns?.filter((col) => col?.colType === "dimension") || [];
    const dimensionCol = dsCols?.find((col) => col.id === dimensionId);
    if (dimensionCol) {
      return dimensionCol?.name || "--";
    }
    return "--";
  };

  return { displayName, getDimensionNameById, getQueryDisplayName };
};

export default useQueryDisplayName;
