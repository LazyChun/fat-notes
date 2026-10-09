import React from "react";
import styles from "./MyFuncsHeader.less";
import classnames from "classnames";
import { Input } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { setMyFuncsFilterValue } from "reducers/extension/extensionSlice";
import { TagsSelector } from "components";

const MyFuncsHeader: React.FC = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const myFuncsFilterValue = useAppSelector(
    (state) => state.extension.myFuncsFilterValue,
  );

  const handleSearchTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    dispatch(
      setMyFuncsFilterValue({
        ...myFuncsFilterValue,
        searchText: e.target.value,
      }),
    );
  };

  const handleTagsChange = (tagIds: string[]) => {
    dispatch(
      setMyFuncsFilterValue({
        ...myFuncsFilterValue,
        tags: tagIds,
      }),
    );
  };

  return (
    <div className={classnames(styles.header)}>
      <Input
        size="small"
        placeholder={i18n.text("extensions.myFuncs.search.placeholder")}
        prefix={<SearchOutlined />}
        value={myFuncsFilterValue.searchText}
        onChange={handleSearchTextChange}
        className={styles.searchInput}
        allowClear
      />
      <div className={styles.tagsFilter}>
        <TagsSelector
          value={myFuncsFilterValue.tags}
          onChange={handleTagsChange}
          placeholderTextId="extensions.myFuncs.tags"
        />
      </div>
    </div>
  );
};

export default MyFuncsHeader;
