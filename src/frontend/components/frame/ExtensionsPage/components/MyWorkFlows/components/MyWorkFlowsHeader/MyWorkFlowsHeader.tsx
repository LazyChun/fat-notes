import React from "react";
import styles from "./MyWorkFlowsHeader.less";
import classnames from "classnames";
import { Input } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { setMyWorkFlowsFilterValue } from "reducers/extension/extensionSlice";
import { TagsSelector } from "components";

const MyWorkFlowsHeader: React.FC = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const myWorkFlowsFilterValue = useAppSelector(
    (state) => state.extension.myWorkFlowsFilterValue,
  );

  const handleSearchTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    dispatch(
      setMyWorkFlowsFilterValue({
        ...myWorkFlowsFilterValue,
        searchText: e.target.value,
      }),
    );
  };

  const handleTagsChange = (tagIds: string[]) => {
    dispatch(
      setMyWorkFlowsFilterValue({
        ...myWorkFlowsFilterValue,
        tags: tagIds,
      }),
    );
  };

  return (
    <div className={classnames(styles.header)}>
      <Input
        size="small"
        placeholder={i18n.text("extensions.myWorkFlows.search.placeholder")}
        prefix={<SearchOutlined />}
        value={myWorkFlowsFilterValue.searchText}
        onChange={handleSearchTextChange}
        className={styles.searchInput}
        allowClear
      />
      <div className={styles.tagsFilter}>
        <TagsSelector
          value={myWorkFlowsFilterValue.tags}
          onChange={handleTagsChange}
          placeholderTextId="extensions.myWorkFlows.tags"
        />
      </div>
    </div>
  );
};

export default MyWorkFlowsHeader;
