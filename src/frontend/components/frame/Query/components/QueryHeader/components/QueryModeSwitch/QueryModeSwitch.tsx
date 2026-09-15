/*
 * 查询模式切换 metric-指标查询 table-数据表查询
 */
import React, { useContext, useMemo } from "react";
import classNames from "classnames";
import styles from "./QueryModeSwitch.less";
import { Segmented } from "antd";
import { useI18n } from "hooks";
import { QueryContext } from "../../../query";

const QueryModeSwitch = () => {
  const i18n = useI18n();
  const { query, updateQuery } = useContext(QueryContext);

  if (query.type !== "query") {
    return null;
  }

  const mode = query.queryMode || "metric";

  const options = useMemo(() => {
    return [
      {
        label: i18n.text("block.query.mode.metric"),
        value: "metric",
      },
      {
        label: i18n.text("block.query.mode.table"),
        value: "table",
      },
    ];
  }, [i18n.locale]);

  const handleChange = (value: string) => {
    updateQuery({
      ...query,
      queryMode: value,
    });
  };

  return (
    <div className={classNames(styles.container)}>
      <Segmented
        size="small"
        options={options}
        value={mode}
        onChange={handleChange}
      />
    </div>
  );
};

export default QueryModeSwitch;
