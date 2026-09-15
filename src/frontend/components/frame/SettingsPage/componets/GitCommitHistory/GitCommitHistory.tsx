import React, { useEffect, useState, useMemo, useCallback } from "react";
import { Table, Typography, Tag } from "antd";
import { useI18n } from "hooks";
import styles from "./GitCommitHistory.less";
import { time } from "utils";
import { GitCommitHistoryHeader } from "./components";
import { HighLightText } from "components";

interface GitLog {
  hash: string;
  author: string;
  date: string;
  message: string;
  refs: string;
}

const GitCommitHistory: React.FC = () => {
  const [logs, setLogs] = useState<GitLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterText, setFilterText] = useState("");
  const i18n = useI18n();

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await $.get<GitLog[]>("app/git/log");
      if (resp.isOk) {
        setLogs(resp.data);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const filteredLogs = useMemo(() => {
    if (!filterText.trim()) return logs;
    const lower = filterText.toLowerCase();
    return logs.filter(
      (log) =>
        log.message.toLowerCase().includes(lower) ||
        log.author.toLowerCase().includes(lower) ||
        log.hash.toLowerCase().includes(lower),
    );
  }, [logs, filterText]);

  const columns = [
    {
      title: "Graph",
      dataIndex: "graph",
      key: "graph",
      width: 60,
      render: (_: any, __: any, index: number) => (
        <div className={styles.graphCell}>
          {index !== 0 && <div className={styles.lineTop} />}
          {index !== logs.length - 1 && <div className={styles.lineBottom} />}
          <div className={styles.circle} />
        </div>
      ),
    },
    {
      title: "Description",
      dataIndex: "message",
      key: "message",
      render: (text: string, record: GitLog) => (
        <div className={styles.descCell}>
          {record.refs && (
            <span className={styles.refs}>
              {record.refs.split(",").map((ref) => {
                const trimmed = ref.trim();
                if (!trimmed) return null;
                const isHead = trimmed.includes("HEAD");
                return (
                  <Tag
                    color={isHead ? "blue" : "default"}
                    key={trimmed}
                    style={{ marginRight: 4 }}
                  >
                    {trimmed.replace("HEAD -> ", "")}
                  </Tag>
                );
              })}
            </span>
          )}
          <HighLightText searchText={filterText}>{text}</HighLightText>
        </div>
      ),
    },
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      width: 200,
      render: (text: string) => time.format(text),
    },
    {
      title: "Author",
      dataIndex: "author",
      key: "author",
      width: 120,
      render: (text: string) => (
        <HighLightText searchText={filterText}>{text}</HighLightText>
      ),
    },
    {
      title: "Commit",
      dataIndex: "hash",
      key: "hash",
      width: 100,
      render: (text: string) => (
        <Typography.Text copyable={{ text }}>
          <HighLightText searchText={filterText}>
            {text.substring(0, 8)}
          </HighLightText>
        </Typography.Text>
      ),
    },
  ];

  return (
    <div className={styles.container}>
      <GitCommitHistoryHeader
        filterText={filterText}
        onFilterChange={setFilterText}
        onRefresh={fetchLogs}
        loading={loading}
      />
      <Table
        dataSource={filteredLogs}
        columns={columns}
        rowKey="hash"
        loading={loading}
        pagination={false}
        size="small"
      />
    </div>
  );
};

export default GitCommitHistory;
