import React, { useContext, useEffect, useMemo } from "react";
import styles from "./DsSelector.less";
import classNames from "classnames";
import { QueryContext } from "../../../query";
import { Select } from "antd";
import { useDbs } from "hooks";
import { DbIcon, Tip, HighLightText } from "components";
import { head, trim } from "lodash";
import { If, Then, Else } from "react-if";
import { useI18n } from "hooks";
import { useSafeState } from "ahooks";
import { matchPinyin } from "@/utils/pinyinMatch";

// 数据源选择
const DsSelector = () => {
  const { query, updateQuery } = useContext(QueryContext);
  const { dsItems, getDbItemByDsItemId } = useDbs();
  const i18n = useI18n();
  const [searchValue, setSearchValue] = useSafeState("");
  // 选择数据源
  const handleSelectDbSource = (dbSourceId: string) => {
    updateQuery({ ...query, dbSource: dbSourceId });
  };
  // 初始化选择数据源
  useEffect(() => {
    if (query && !query.dbSource) {
      const firstDsItem = head(dsItems);
      if (firstDsItem) {
        updateQuery({ ...query, dbSource: firstDsItem.id });
      }
    }
  }, [query.dbSource, dsItems.length]);
  const showDsItems = useMemo(() => {
    return dsItems.filter((dsItem) =>
      matchPinyin(dsItem?.name || "", trim(searchValue)),
    );
  }, [$.toKey(dsItems), searchValue]);
  return (
    <div className={classNames(styles.container)}>
      <If condition={query.type === "query"}>
        <Then>
          <Select
            size={"small"}
            style={{ width: 150 }}
            onSelect={(v) => handleSelectDbSource(v)}
            value={query.dbSource || undefined}
            placeholder={i18n.text("block.query.ds.placeholder")}
            showSearch
            filterOption={false}
            searchValue={searchValue}
            onSearch={(v) => setSearchValue(v)}
          >
            {showDsItems.map((dsItem) => {
              const dbItem = getDbItemByDsItemId(dsItem.id);
              return (
                <Select.Option key={dsItem.id} value={dsItem.id}>
                  <div className={classNames(styles.selectItem)}>
                    <DbIcon dbType={dbItem.dbType} size={16} />
                    <Tip text={dsItem.name}>
                      <HighLightText searchText={searchValue}>
                        {dsItem.name}
                      </HighLightText>
                    </Tip>
                  </div>
                </Select.Option>
              );
            })}
          </Select>
        </Then>
        <Else>{i18n.text("block.query.expression")}</Else>
      </If>
    </div>
  );
};

export default DsSelector;
