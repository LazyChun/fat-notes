import React, { useRef, useState, useLayoutEffect } from "react";
import { Table, Tag, Button, Empty } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import { onFetchRunning, onFetchCompleted, onStopRun, RunRecord } from "reducers/run/runSlice";
import styles from "./RunningTab.less";

interface RunningTabProps {
  dataSource: RunRecord[];
  loading: boolean;
  onNavigateToScheduleRule?: (ruleId: string) => void;
}

const RunningTab: React.FC<RunningTabProps> = ({
  dataSource,
  loading,
  onNavigateToScheduleRule,
}) => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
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

  const handleStop = (runId: string) => {
    dispatch(onStopRun({ runId })).then(() => {
      dispatch(onFetchRunning());
      dispatch(onFetchCompleted());
    });
  };

  const expandedRowRender = (record: RunRecord) => {
    const blocks = record.widgets_json || [];
    if (blocks.length === 0) {
      return (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={i18n.text("run.noFlowBlocks")}
        />
      );
    }
    return (
      <div className={styles.subWorkflows}>
        {blocks.map((blockId: string, index: number) => (
          <div key={blockId} className={styles.subWorkflowItem}>
            <Tag>{`${i18n.text("run.table.workflows")} ${index + 1}`}</Tag>
            <span className={styles.blockId}>{blockId}</span>
          </div>
        ))}
      </div>
    );
  };

  const columns = [
    {
      title: i18n.text("run.table.boardName"),
      dataIndex: "board_name",
      key: "board_name",
      ellipsis: true,
    },
    {
      title: i18n.text("run.table.status"),
      dataIndex: "status",
      key: "status",
      width: 100,
      render: () => (
        <Tag color="processing">{i18n.text("run.status.running")}</Tag>
      ),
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
        record.run_type === "scheduled"
          ? (record.execution_count ?? "-")
          : 1,
    },
    {
      title: i18n.text("run.table.startTime"),
      dataIndex: "started_at",
      key: "started_at",
      width: 180,
      render: (val: number) => formatTime(val),
    },
    {
      title: i18n.text("run.table.actions"),
      key: "actions",
      width: 100,
      render: (_: unknown, record: RunRecord) => (
        <Button
          type="link"
          size="small"
          danger
          onClick={() => handleStop(record.id)}
        >
          {i18n.text("common.cancel")}
        </Button>
      ),
    },
  ];

  return (
    <div ref={containerRef} style={{ height: "100%" }}>
      <Table
        dataSource={dataSource}
        columns={columns}
        rowKey="id"
        size="small"
        loading={loading}
        pagination={false}
        scroll={{ x: "max-content", y: scrollY - 40 }}
        expandable={{
          expandedRowRender,
          rowExpandable: (record) =>
            Array.isArray(record.widgets_json) &&
            record.widgets_json.length > 0,
        }}
        locale={{
          emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />,
        }}
      />
    </div>
  );
};

export default RunningTab;
