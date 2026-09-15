import React from "react";
import { Input, Button, Space } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import styles from "./GitCommitHistoryHeader.less";

interface GitCommitHistoryHeaderProps {
  filterText: string;
  onFilterChange: (val: string) => void;
  onRefresh: () => void;
  loading: boolean;
}

const GitCommitHistoryHeader: React.FC<GitCommitHistoryHeaderProps> = ({
  filterText,
  onFilterChange,
  onRefresh,
  loading,
}) => {
  const i18n = useI18n();

  return (
    <div className={styles.container}>
      <Space.Compact style={{ width: "100%" }}>
        <Input
          placeholder={i18n.text("settings.git.commitHistory.filter.placeholder")}
          value={filterText}
          onChange={(e) => onFilterChange(e.target.value)}
          allowClear
        />
        <Button
          icon={<ReloadOutlined spin={loading} />}
          onClick={onRefresh}
          loading={loading}
        >
          {i18n.text("common.refresh")}
        </Button>
      </Space.Compact>
    </div>
  );
};

export default GitCommitHistoryHeader;