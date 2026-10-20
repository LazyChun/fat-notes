import React, { useContext, useMemo } from "react";
import classNames from "classnames";
import styles from "./MetricSelect.less";
import { Select } from "antd";
import { useI18n } from "hooks";
import { QueryContext } from "../../../query";
import { useDbs } from "hooks";
import { Tip, HighLightText } from "components";
import { useSafeState } from "ahooks";
import { basic } from "utils";
import { matchPinyin } from "@/utils/pinyinMatch";

const MetricSelect = () => {
  const { query, updateQuery } = useContext(QueryContext);
  const i18n = useI18n();
  const { dsItems } = useDbs();
  const dsItem = dsItems?.find((item) => item.id === query?.dbSource);
  const [searchValue, setSearchValue] = useSafeState("");
  const metricsTables = useMemo(() => {
    return (
      dsItem?.tables?.filter(
        (t) =>
          t.columns?.find((c) => c.colType === "metric") &&
          matchPinyin(t.name, searchValue),
      ) || []
    );
  }, [$.toKey(dsItem?.tables, searchValue)]);

  // 选择指标
  const handleSelectMetric = (dsTableId: string) => {
    updateQuery({
      ...query,
      dataConfig: {
        ...query.dataConfig,
        dsTableId,
        funcs: [],
        filters: [{ id: basic.uuid(), operator: "equal" }],
      },
    });
  };
  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.title)}>
        {i18n.text("block.dbSource.tableColumn.metric")}
      </div>
      <Select
        style={{ width: 200, marginTop: 4 }}
        placeholder={i18n.text(
          "block.dbSource.tableColumn.metric.placeholder"
        )}
        value={query.dataConfig?.dsTableId || undefined}
        onSelect={(v) => handleSelectMetric(v)}
        showSearch
        searchValue={searchValue}
        filterOption={false}
        onSearch={(v) => setSearchValue(v)}
      >
        {metricsTables.map((t) => {
          return (
            <Select.Option key={t.id} value={t.id}>
              <Tip text={t.name}>
                <HighLightText searchText={searchValue}>{t.name}</HighLightText>
              </Tip>
            </Select.Option>
          );
        })}
      </Select>
    </div>
  );
};

export default MetricSelect;
