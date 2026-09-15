/*
 * 分组字段 多选
 */
import React, { useContext, useMemo } from "react";
import classNames from "classnames";
import styles from "./GroupFields.less";
import { Select } from "antd";
import { useI18n, useDbs } from "hooks";
import { QueryContext } from "../../../query";

const GroupFields = () => {
  const { query, updateQuery } = useContext(QueryContext);
  const i18n = useI18n();
  const { dsItems } = useDbs();
  const dsItem = dsItems?.find((item) => item.id === query?.dbSource);
  const dsTable = dsItem?.tables?.find(
    (t) => t.id === query.dataConfig?.dsTableId,
  );
  const dsColumns = dsTable?.columns || [];

  const options = useMemo(() => {
    return dsColumns.map((c) => ({ label: c.name, value: c.id }));
  }, [$.toKey(dsColumns)]);

  const value = query.tableConfig?.groups || [];

  const handleChange = (v: string[]) => {
    updateQuery({
      ...query,
      tableConfig: {
        ...(query.tableConfig || {}),
        groups: v,
      },
    });
  };

  if (!query.dataConfig?.dsTableId) return null;

  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.title)}>
        {i18n.text("block.query.table.groups")}
      </div>
      <Select
        mode="multiple"
        style={{ width: 240, marginTop: 4 }}
        value={value}
        maxTagCount={"responsive"}
        onChange={handleChange}
        options={options}
        placeholder={i18n.text("block.query.table.groups.placeholder")}
        allowClear
      />
    </div>
  );
};

export default GroupFields;
