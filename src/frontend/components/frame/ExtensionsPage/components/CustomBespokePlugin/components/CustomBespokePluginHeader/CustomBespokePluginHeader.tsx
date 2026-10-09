import React from "react";
import styles from "./CustomBespokePluginHeader.less";
import classnames from "classnames";
import { Button, Input } from "antd";
import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";

interface CustomBespokePluginHeaderProps {
  searchText: string;
  onSearchTextChange: (value: string) => void;
  onCreate: () => void;
}

const CustomBespokePluginHeader: React.FC<CustomBespokePluginHeaderProps> = (
  props,
) => {
  const { searchText, onSearchTextChange, onCreate } = props;
  const i18n = useI18n();

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSearchTextChange(e.target.value);
  };

  return (
    <div className={classnames(styles.header)}>
      <Input
        size="small"
        placeholder={i18n.text("bespokePlugin.search.placeholder")}
        prefix={<SearchOutlined />}
        value={searchText}
        onChange={handleSearchChange}
        className={styles.searchInput}
        allowClear
      />
      <div className={styles.spacer} />
      <Button
        type="primary"
        size="small"
        icon={<PlusOutlined />}
        onClick={onCreate}
      >
        {i18n.text("bespokePlugin.action.create")}
      </Button>
    </div>
  );
};

export default CustomBespokePluginHeader;
