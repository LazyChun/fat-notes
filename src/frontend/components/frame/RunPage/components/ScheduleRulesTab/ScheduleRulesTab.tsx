import React, { useRef, useState, useLayoutEffect } from "react";
import { Table, Button, Space, Popconfirm, Switch, Empty } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import {
  onUpdateScheduleRule,
  onDeleteScheduleRule,
  ScheduleRule,
} from "reducers/run/runSlice";
import styles from "./ScheduleRulesTab.less";

interface ScheduleRulesTabProps {
  dataSource: ScheduleRule[];
  onEditRule: (rule: ScheduleRule) => void;
}

const ScheduleRulesTab: React.FC<ScheduleRulesTabProps> = ({
  dataSource,
  onEditRule,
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

  const columns = [
    {
      title: i18n.text("run.schedule.name"),
      dataIndex: "name",
      key: "name",
      ellipsis: true,
      width: 160,
      fixed: "left" as const,
    },
    {
      title: i18n.text("run.schedule.cronExpr"),
      dataIndex: "cron_expr",
      key: "cron_expr",
      width: 160,
    },
    {
      title: i18n.text("run.schedule.executionCount"),
      dataIndex: "execution_count",
      key: "execution_count",
      width: 80,
      render: (val: number) => val ?? 0,
    },
    {
      title: i18n.text("run.table.boardName"),
      dataIndex: "board_name",
      key: "board_name",
      ellipsis: true,
      render: (text: string) => (
        <span style={{ color: text === "[通用]" ? "#999" : undefined }}>
          {text}
        </span>
      ),
    },
    {
      title: i18n.text("run.schedule.enabled"),
      dataIndex: "enabled",
      key: "enabled",
      width: 80,
      fixed: "right" as const,
      render: (enabled: boolean, record: ScheduleRule) => (
        <Switch
          size="small"
          checked={enabled}
          onChange={(checked) =>
            dispatch(onUpdateScheduleRule({ id: record.id, enabled: checked }))
          }
        />
      ),
    },
    {
      title: i18n.text("run.table.actions"),
      key: "actions",
      width: 120,
      fixed: "right" as const,
      render: (_: unknown, record: ScheduleRule) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => onEditRule(record)}>
            {i18n.text("common.edit")}
          </Button>
          <Popconfirm
            title={i18n.text("run.confirm.delete")}
            onConfirm={() => dispatch(onDeleteScheduleRule({ id: record.id }))}
            okText={i18n.text("common.ok")}
            cancelText={i18n.text("common.cancel")}
          >
            <Button type="link" size="small" danger>
              {i18n.text("common.delete")}
            </Button>
          </Popconfirm>
        </Space>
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
        pagination={false}
        scroll={{ x: "max-content", y: scrollY - 40 }}
        locale={{
          emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />,
        }}
      />
    </div>
  );
};

export default ScheduleRulesTab;
