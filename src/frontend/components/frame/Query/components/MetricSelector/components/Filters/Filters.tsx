import React, { useContext, useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./Filters.less";
import { useBoardVariableMentions, useDbs, useI18n } from "hooks";
import { FatFilter } from "components";
import { QueryContext } from "../../../query";
import { isEmpty, omit } from "lodash";
import { basic, ds } from "utils";

const Filters = () => {
  const i18n = useI18n();
  const { query, updateQuery, item } = useContext(QueryContext);
  const mentionVars = useBoardVariableMentions(item?.boardId);
  const { dbItems, dsItems } = useDbs();
  const dsItem = dsItems.find((item) => item.id == query.dbSource);
  const dsTable = dsItem?.tables?.find(
    (t) => t.id === query.dataConfig?.dsTableId
  );
  const dsColumns = dsTable?.columns || [];
  useEffect(() => {
    if (isEmpty(query.dataConfig?.filters)) {
      updateQuery({
        ...query,
        dataConfig: {
          ...query.dataConfig,
          filters: [{ id: basic.uuid(), operator: "equal" }],
        },
      });
    }
  }, []);
  // 更新过滤条件
  const handleUdpateItems = (items: Block.Filter[]) => {
    updateQuery({
      ...query,
      dataConfig: {
        ...omit(query.dataConfig, ["filters"]),
        filters: items,
      },
    });
  };
  const dsFilterOptions = useMemo(() => {
    return ds.getDsFilterOptionsByCols(
      dsColumns.filter(
        (dsCol) =>
          dsCol.colType !== "metric" && !["ID", "id"].includes(dsCol.name)
      ),
      dsItem?.dbId,
      dsTable?.dbTableId,
      i18n.text,
      dbItems
    );
  }, [dsColumns, i18n.locale, dbItems, dsItem]);

  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.title)}>
        {i18n.text("block.query.filter")}
      </div>
      <FatFilter
        options={dsFilterOptions}
        mode={"intuitive"}
        inputSize={"middle"}
        items={query.dataConfig?.filters || []}
        onUpdateItems={(items) => handleUdpateItems(items)}
        vars={mentionVars}
        noPadding
      />
    </div>
  );
};

export default Filters;
