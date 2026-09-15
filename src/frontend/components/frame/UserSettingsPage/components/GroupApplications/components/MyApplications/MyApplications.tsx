import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Modal, Select, Space, Table, message } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { requests, time } from "utils";
import StatusTag from "../StatusTag/StatusTag";
import styles from "../../GroupApplications.less";

type ApplicationStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled"
  | string;

interface GroupApplicationItem {
  id: string;
  group_id: string;
  group_name: string;
  user_id: string;
  user_name: string;
  status: ApplicationStatus;
  message: string;
  review_message: string | null;
  created_at: number | null;
  updated_at: number | null;
  reviewed_by: string | null;
  reviewed_at: number | null;
}

interface PageData<T> {
  list?: T[];
  total?: number;
  page?: number;
  page_size?: number;
}

type StatusFilter = "all" | "pending" | "approved" | "rejected" | "cancelled";

const MyApplications = () => {
  const i18n = useI18n();
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<GroupApplicationItem[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<StatusFilter>("pending");
  const [cancelSubmittingId, setCancelSubmittingId] = useState<string | null>(
    null,
  );

  const statusOptions = useMemo(
    () => [
      { value: "all", label: i18n.text("user.groupApplications.status.all") },
      {
        value: "pending",
        label: i18n.text("user.groupApplications.status.pending"),
      },
      {
        value: "approved",
        label: i18n.text("user.groupApplications.status.approved"),
      },
      {
        value: "rejected",
        label: i18n.text("user.groupApplications.status.rejected"),
      },
      {
        value: "cancelled",
        label: i18n.text("user.groupApplications.status.cancelled"),
      },
    ],
    [i18n.locale],
  );

  const fetchApplications = useCallback(
    async (targetPage: number, targetStatus: StatusFilter) => {
      setLoading(true);
      try {
        const params: Record<string, unknown> = {
          page: targetPage,
          page_size: pageSize,
        };
        if (targetStatus !== "all") {
          params.status = targetStatus;
        }

        const res = await requests.get<PageData<GroupApplicationItem>>(
          "/app/server/myGroupApplications",
          params,
        );
        if (res.code === 200) {
          setItems(res.data?.list || []);
          setTotal(res.data?.total || 0);
        } else {
          message.error(
            res.message || i18n.text("user.groupApplications.error.fetch"),
          );
        }
      } catch {
        message.error(i18n.text("user.groupApplications.error.network"));
      } finally {
        setLoading(false);
      }
    },
    [i18n.locale, pageSize],
  );

  useEffect(() => {
    fetchApplications(page, status);
  }, [fetchApplications, page, status]);

  const handleCancelApplication = useCallback(
    async (applicationId: string) => {
      const confirmed = await new Promise<boolean>((resolve) => {
        Modal.confirm({
          title: i18n.text("user.groupApplications.cancel.confirm.title"),
          content: i18n.text("user.groupApplications.cancel.confirm.content"),
          okText: i18n.text("common.ok"),
          cancelText: i18n.text("common.cancel"),
          okButtonProps: { danger: true },
          onOk: () => resolve(true),
          onCancel: () => resolve(false),
        });
      });

      if (!confirmed) return;

      setCancelSubmittingId(applicationId);
      try {
        const res = await requests.put<unknown>(
          `/app/server/group-applications/${applicationId}/cancel`,
          {},
        );
        if (res.code === 200) {
          message.success(i18n.text("user.groupApplications.cancel.success"));
          await fetchApplications(page, status);
          return;
        }
        message.error(
          res.message || i18n.text("user.groupApplications.cancel.error"),
        );
      } catch {
        message.error(i18n.text("user.groupApplications.error.network"));
      } finally {
        setCancelSubmittingId(null);
      }
    },
    [fetchApplications, i18n.locale, page, status],
  );

  const columns = useMemo(
    () => [
      {
        title: i18n.text("user.groupApplications.column.groupName"),
        dataIndex: "group_name",
        key: "group_name",
        minWidth: 200,
        ellipsis: true,
      },
      {
        title: i18n.text("user.groupApplications.column.status"),
        dataIndex: "status",
        key: "status",
        render: (val: ApplicationStatus) => <StatusTag status={val} />,
      },
      {
        title: i18n.text("user.groupApplications.column.message"),
        dataIndex: "message",
        key: "message",
        ellipsis: true,
        render: (val: string) => val || "--",
      },
      {
        title: i18n.text("user.groupApplications.column.reviewMessage"),
        dataIndex: "review_message",
        key: "review_message",
        ellipsis: true,
        render: (val: string | null) => val || "--",
      },
      {
        title: i18n.text("user.groupApplications.column.createdAt"),
        dataIndex: "created_at",
        key: "created_at",
        minWidth: 150,
        width: 150,
        render: (val: number | null) => (val ? time.format(val) : "--"),
      },
      {
        title: i18n.text("user.groupApplications.column.actions"),
        key: "actions",
        width: 120,
        render: (_: unknown, record: GroupApplicationItem) => {
          const isPending = (record.status || "").toLowerCase() === "pending";
          if (!isPending) return null;
          return (
            <Button
              size="small"
              danger
              loading={cancelSubmittingId === record.id}
              onClick={() => handleCancelApplication(record.id)}
            >
              {i18n.text("user.groupApplications.action.cancel")}
            </Button>
          );
        },
      },
    ],
    [cancelSubmittingId, handleCancelApplication, i18n.locale],
  );

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <Space>
          <span className={styles.label}>
            {i18n.text("user.groupApplications.filter.status")}
          </span>
          <Select
            value={status}
            options={statusOptions}
            style={{ width: 160 }}
            onChange={(next) => {
              setPage(1);
              setStatus(next as StatusFilter);
            }}
          />
        </Space>

        <Button
          icon={<ReloadOutlined />}
          onClick={() => fetchApplications(page, status)}
          loading={loading}
        >
          {i18n.text("common.refresh")}
        </Button>
      </div>

      <Table<GroupApplicationItem>
        loading={loading}
        rowKey="id"
        size={"small"}
        dataSource={items}
        columns={columns}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: false,
          onChange: (nextPage) => setPage(nextPage),
        }}
      />
    </div>
  );
};

export default MyApplications;
