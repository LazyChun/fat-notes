import React from "react";
import styles from "./SearchOptions.less";
import classNames from "classnames";
import { Input } from "antd";
import { useI18n } from "hooks";
import { Icon } from "components";
import { IconType } from "enums";
import { onOptionsSearch } from "reducers/block/blockEditSlice";
import { useAppSelector, useAppDispatch } from "reducers/store";

// 属性查找
const SearchOptions = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const searchValue = useAppSelector(
    (state) => state.blockEdit.optionsSearchValue
  );
  const handleSerch = (value: string) => {
    dispatch(onOptionsSearch(value));
  };
  return (
    <div className={classNames(styles.container)}>
      <Input
        className={classNames(styles.searchInput)}
        value={searchValue}
        prefix={<Icon size={16} type={IconType.SEARCH} />}
        placeholder={i18n.text("block.config.searchOptions.placeholder")}
        onChange={(e) => handleSerch(e.target.value)}
        allowClear
        onClear={() => handleSerch("")}
      />
    </div>
  );
};

export default SearchOptions;
