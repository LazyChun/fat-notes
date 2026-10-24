/*
 * 数据表查询过滤条件
 */
import React, { useContext, useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./TableFilters.less";
import { useBoardVariableMentions, useDbs, useI18n } from "hooks";
import { FatFilter } from "components";
import { QueryContext } from "../../../query";
import { isEmpty, omit } from "lodash";
import { basic, ds } from "utils";

const TableFilters = () => {
  const i18n = useI18n();
  const { query, updateQuery, item } = useContext(QueryContext);
  const mentionVars = useBoardVariableMentions(item?.boardId);
  const { dbItems, dsItems } = useDbs();
  const dsItem = dsItems.find((item) => item.id == query.dbSource);
  const dsTable = dsItem?.tables?.find(
    (t) => t.id === query.dataConfig?.dsTableId,
  );
  const dsColumns = dsTable?.columns || [];
  const tableConfig = query.tableConfig;

  useEffect(() => {
    if (query.dataConfig?.dsTableId && isEmpty(tableConfig?.filters)) {
      updateQuery({
        ...query,
        tableConfig: {
          ...(tableConfig || {}),
          filters: [{ id: basic.uuid(), operator: "equal" }],
        },
      });
    }
  }, [query.dataConfig?.dsTableId]);

  const handleUpdateItems = (items: Block.Filter[]) => {
    updateQuery({
      ...query,
      tableConfig: {
        ...omit(tableConfig || {}, ["filters"]),
        filters: items,
      },
    });
  };

  const dsFilterOptions = useMemo(() => {
    return ds.getDsFilterOptionsByCols(
      dsColumns.filter((dsCol) => !["ID", "id"].includes(dsCol.name)),
      dsItem?.dbId,
      dsTable?.dbTableId,
      i18n.text,
      dbItems,
    );
  }, [dsColumns, i18n.locale, dbItems, dsItem]);

  if (!query.dataConfig?.dsTableId) return null;

  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.title)}>
        {i18n.text("block.query.filter")}
      </div>
      <FatFilter
        options={dsFilterOptions}
        mode={"intuitive"}
        inputSize={"middle"}
        items={tableConfig?.filters || []}
        onUpdateItems={(items) => handleUpdateItems(items)}
        vars={mentionVars}
        noPadding
      />
    </div>
  );
};

export default TableFilters;
