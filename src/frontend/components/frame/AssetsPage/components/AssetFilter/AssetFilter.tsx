import React from "react";
import styles from "./AssetFilter.less";
import { Input, Select, Space } from "antd";
import { useI18n } from "hooks";
import { useAppSelector } from "reducers/store";
import { AssetFileType } from "enums";
import { TagsSelector } from "components";

interface AssetFilterProps {
  keyword: string;
  onKeywordChange: (val: string) => void;
  fileType: string[];
  onFileTypeChange: (val: string[]) => void;
  tags: string[];
  onTagsChange: (val: string[]) => void;
}

const AssetFilter = (props: AssetFilterProps) => {
  const {
    keyword,
    onKeywordChange,
    fileType,
    onFileTypeChange,
    tags,
    onTagsChange,
  } = props;

  const i18n = useI18n();
  const categories = useAppSelector((state) => state.asset.categories);

  const fileTypeOptions = (
    Object.keys(AssetFileType) as Array<keyof typeof AssetFileType>
  ).map((key) => ({
    label: AssetFileType[key].toUpperCase(),
    value: AssetFileType[key],
  }));

  return (
    <div className={styles.container}>
      <Space.Compact style={{ width: "100%" }}>
        <Space.Addon>{i18n.text("asset.filter.search")}</Space.Addon>
        <Input
          placeholder={i18n.text("asset.filter.search.placeholder")}
          value={keyword}
          size="small"
          onChange={(e) => onKeywordChange(e.target.value)}
          style={{ flex: 1 }}
          allowClear
        />
        <Select
          mode="multiple"
          placeholder={i18n.text("common.asset.fileType")}
          value={fileType}
          onChange={onFileTypeChange}
          options={fileTypeOptions}
          size="small"
          maxTagCount={"responsive"}
          style={{ minWidth: 140, maxWidth: 200 }}
          allowClear
        />
        <TagsSelector
          placeholderTextId="common.asset.tags"
          value={tags}
          maxTagCount="responsive"
          onChange={onTagsChange}
          style={{ minWidth: 200, maxWidth: 300 }}
          size="small"
          allowClear
        />
      </Space.Compact>
    </div>
  );
};

export default AssetFilter;
