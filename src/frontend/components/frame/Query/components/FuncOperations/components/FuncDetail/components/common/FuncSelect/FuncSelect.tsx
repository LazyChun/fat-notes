import React, { useContext, useEffect, useMemo } from "react";
import styles from "./FuncSelect.less";
import classNames from "classnames";
import { FatForm, HighLightText } from "components";
import { useI18n } from "hooks";
import { Select } from "antd";
import { QueryContext } from "@/components/frame/Query/components/query";
import { trim } from "lodash";
import { useSafeState } from "ahooks";
import { matchPinyin } from "@/utils/pinyinMatch";

interface FuncSelectProps {
  title: string;
  funcItem: Block.DataFunction;
  defaultValue?: string;
  options: { label: string; value: string }[];
}

const FuncSelect = (props: FuncSelectProps) => {
  const { options, title, funcItem, defaultValue } = props;
  const { query, updateQuery } = useContext(QueryContext);
  const i18n = useI18n();
  const [searchValue, setSearchValue] = useSafeState("");
  const handleSelect = (v: string) => {
    updateQuery({
      ...query,
      dataConfig: {
        ...query.dataConfig,
        funcs: query.dataConfig?.funcs?.map((f) => {
          if (f.id === funcItem.id) {
            return {
              ...f,
              value: v,
            };
          }
          return f;
        }),
      },
    });
  };

  useEffect(() => {
    if (options.length && !funcItem.value) {
      handleSelect(defaultValue);
    }
  }, [funcItem?.value]);

  const filterOptions = useMemo(() => {
    return options.filter((item) =>
      matchPinyin(item.label, trim(searchValue)),
    );
  }, [searchValue, $.toKey(options)]);

  return (
    <FatForm.Item style={{ marginBottom: 0 }} label={title}>
      <Select
        className={classNames(styles.select)}
        value={funcItem.value}
        showSearch
        filterOption={false}
        searchValue={searchValue}
        onSearch={(v) => setSearchValue(v)}
        size={"small"}
        placeholder={i18n.text("common.select.placeohoder")}
        onSelect={(v) => handleSelect(v)}
      >
        {filterOptions.map((item) => {
          return (
            <Select.Option key={item.value} value={item.value}>
              <HighLightText searchText={searchValue}>
                {item.label}
              </HighLightText>
            </Select.Option>
          );
        })}
      </Select>
    </FatForm.Item>
  );
};

export default FuncSelect;
