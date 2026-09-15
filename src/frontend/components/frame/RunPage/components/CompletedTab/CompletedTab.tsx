import React, { useRef, useState, useLayoutEffect } from "react";
import { Table, Tag, Empty, Button } from "antd";
import { useI18n } from "hooks";
import { RunRecord } from "reducers/run/runSlice";

interface CompletedTabProps {
  dataSource: RunRecord[];
  onNavigateToScheduleRule?: (ruleId: string) => void;
}

const CompletedTab: React.FC<CompletedTabProps> = ({
  dataSource,
  onNavigateToScheduleRule,
}) => {
  const i18n = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollY, setScrollY] = useState(0);

  useLayoutEffect(() => {
    const updateHeight = () => {
      if (containerRef.current) {
        setScrollY(containerRef.current.clientHeight);
      }
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }
    return () => observer.disconnect();
  }, []);

  const formatTime = (timestamp: number) => {
    if (!timestamp) return "-";
    return new Date(timestamp * 1000).toLocaleString();
  };

  const formatDuration = (startedAt: number, finishedAt: number) => {
    if (!startedAt || !finishedAt) return "-";
    const diff = finishedAt - startedAt;
    if (diff < 60) return `${diff}s`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ${diff % 60}s`;
    return `${Math.floor(diff / 3600)}h ${Math.floor((diff % 3600) / 60)}m`;
  };

  const columns = [
    {
      title: i18n.text("run.table.boardName"),
      dataIndex: "board_name",
      key: "board_name",
      ellipsis: true,
      width: "20%",
      fixed: "left" as const,
    },
    {
      title: i18n.text("run.table.status"),
      dataIndex: "status",
      key: "status",
      width: 100,
      render: (status: string) => {
        const color = status === "completed" ? "success" : "error";
        const text =
          status === "completed"
            ? i18n.text("run.status.completed")
            : i18n.text("run.status.failed");
        return <Tag color={color}>{text}</Tag>;
      },
    },
    {
      title: i18n.text("run.table.runRule"),
      dataIndex: "run_type",
      key: "runRule",
      width: 140,
      ellipsis: true,
      render: (_: unknown, record: RunRecord) => {
        if (record.run_type === "scheduled" && record.schedule_rule_id) {
          return (
            <Button
              type="link"
              size="small"
              onClick={() =>
                onNavigateToScheduleRule?.(record.schedule_rule_id!)
              }
            >
              {record.schedule_rule_name || record.schedule_rule_id}
            </Button>
          );
        }
        return <span>{i18n.text("run.action.runNow")}</span>;
      },
    },
    {
      title: i18n.text("run.table.executionCount"),
      dataIndex: "execution_count",
      key: "execution_count",
      width: 100,
      render: (_: unknown, record: RunRecord) =>
        record.run_type === "scheduled" ? (record.execution_count ?? "-") : 1,
    },
    {
      title: i18n.text("run.table.startTime"),
      dataIndex: "started_at",
      key: "started_at",
      width: 180,
      render: (val: number) => formatTime(val),
    },
    {
      title: i18n.text("run.table.endTime"),
      dataIndex: "finished_at",
      key: "finished_at",
      width: 180,
      render: (val: number) => formatTime(val),
    },
    {
      title: i18n.text("run.table.duration"),
      key: "duration",
      width: 120,
      fixed: "right" as const,
      render: (_: unknown, record: RunRecord) =>
        formatDuration(record.started_at, record.finished_at || 0),
    },
  ];

  return (
    <div ref={containerRef} style={{ height: "100%" }}>
      <Table
        dataSource={dataSource}
        columns={columns}
        rowKey="id"
        size="small"
        pagination={false}
        scroll={{ x: "max-content", y: scrollY - 40 }}
        locale={{
          emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />,
        }}
      />
    </div>
  );
};

export default CompletedTab;
